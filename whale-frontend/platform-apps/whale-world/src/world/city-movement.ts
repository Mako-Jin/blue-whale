/**
 * 玩家移动、碰撞与相机跟随（Phase 5.2 第九片）。
 *
 * <p>这一片从 `city.ts` 接走三件事：</p>
 * <ul>
 *   <li><b>走</b>：读方向键 → 转身 → 按速率位移，并把一帧位移拆成 ≤0.1 米的
 *       子步逐段推挤（原因见 {@link substepsFor}）；</li>
 *   <li><b>碰</b>：城里用建筑/城墙盒，殿内换成室内墙盒——两套几何不同的不只是
 *       数据，边界钳位也必须分开（厅在 z=600，套城池钳位会被一帧拖回城外）；</li>
 *   <li><b>看</b>：第三人称跟随 / 第一人称 / 入座取景混合 / 进出殿的瞬移对位。</li>
 * </ul>
 *
 * <p>依赖一律用 options 注入：相机、座位状态机、自动寻路、地面高度、上报通道
 * 都由调用方给。这样这一片既不起场景，也不读 DOM，纯逻辑可单测。</p>
 */

import * as THREE from 'three';
import { AUTO_SPEED } from './autowalk';
import type { DirSink } from './autowalk';
import { stepFirstPersonCamera, stepFollowCamera } from './camera-rig';
import { camBlocked as isCamBlocked, collide as resolveCollide, type Blocker } from './collision';
import { crossedHallDoor } from './city-indoor-session';
import { snapCameraPose, type CamPose } from './hall-transition';
import {
  PLAYER_RADIUS,
  isRunning,
  maxSpeedFor,
  readMoveInput,
  substepsFor,
  turnTowardYaw,
  type KeySource,
} from './movement';
import { wrapYaw, type CameraMode } from './orbit';
import type { SeatController } from './seat';
import { isWalkable, slideWalkable } from './walkable';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** 入座取景目标：镜头略降、略拉近，把戏台框进画面（与站立取景之间按 seatBlend 插值） */
const SEAT_VIEW = { pitch: 0.14, dist: 8.5, rise: -0.55 } as const;

export interface MovePlayer {
  /** 脚下位置（世界坐标） */
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
}

/** 殿内世界的只读探口（共用同一批墙盒与门线） */
export interface IndoorProbe {
  active: () => boolean;
  blockers: () => Blocker[];
  /** 殿门门线（世界坐标）：越过它就要走出殿流程 */
  doorSpot: () => { x: number; z: number };
}

export interface CityMovementOptions {
  keys: KeySource;
  camera: THREE.PerspectiveCamera;
  player: MovePlayer;
  /** 环绕角 / 俯角 / 机距 / 取景抬升；入座取景只在模块内插值，不回写 cam */
  cam: CamPose;
  avatar: THREE.Object3D;
  /** 角色动画（呼吸 / 行走姿态） */
  rig: { update: (dt: number, speed: number) => void };
  seat: SeatController;
  /** 入座后的朝向基准（朝台口） */
  seatFace: { x: number; z: number };
  /** 入座后脚底抬到的台面高度 */
  seatY: number;
  indoor: IndoorProbe;
  /** 厅的驻地高度（殿内地板就是这一层） */
  interiorOriginY: number;
  /** 外墙半边长：正常玩法把玩家钳在城内 */
  outer: number;
  /** 截图/探针的出城模式：为真时不套城池钳位 */
  freeRoam: () => boolean;
  viewMode: () => CameraMode;
  /** 相机是否被外部（截图自由机位）接管：接管时不跑跟随 */
  freeCam: () => boolean;
  /** 脚下地面高度（茶楼台阶优先，范围外回退地形） */
  groundHeight: (x: number, z: number) => number;
  /** 城里的碰撞盒（BLOCKERS） */
  blockers: () => Blocker[];
  /** 位置上报（世界频道，内部按 10Hz 节流） */
  report: (x: number, z: number, yaw: number, speed: number) => void;
  steerAutoWalk: (dt: number, dir: DirSink) => boolean;
  cancelAutoWalk: (reason: string) => void;
  updateAutoWalkGuard: (dt: number) => void;
  exitHall: () => void;
  /** 入座边沿：摆镜、停寻路、换曲牌 HUD、提示都由调用方做 */
  onSit: () => void;
  /** 跟随相机这一帧的位姿（退出屏风时按它插值回去） */
  followPos: THREE.Vector3;
  followTarget: THREE.Vector3;
}

export interface CityMovementHandle {
  updatePlayer: (dt: number) => void;
  updateCamera: (dt: number) => void;
  /** 把相机直接摆到「按当前 cam 参数应有」的位置（进出殿 400 米瞬移不能 lerp） */
  snapCamera: () => void;
}

/**
 * 一帧的控制闭环。
 *
 * <p>推进顺序不能换：先判座位（入座后锁步直接 return），再读输入与自动寻路，
 * 再分子步推挤，最后才判出殿与上报——先判出殿会把刚跨过门线的那一小步丢掉。</p>
 */
export function createCityMovement(options: CityMovementOptions): CityMovementHandle {
  const {
    keys,
    camera,
    player,
    cam,
    avatar,
    rig,
    seat,
    seatFace,
    seatY,
    indoor,
    interiorOriginY,
    outer,
    freeRoam,
    viewMode,
    freeCam,
    groundHeight,
    blockers,
    report,
    steerAutoWalk,
    cancelAutoWalk,
    updateAutoWalkGuard,
    exitHall,
    onSit,
    followPos,
    followTarget,
  } = options;

  const moveDir = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  /** 入座取景插值结果（每帧重算，不回写 cam） */
  const camView = { yaw: 0, pitch: 0, dist: 0, rise: 0 };
  let seatBlend = 0;

  /** 建筑碰撞：几何全部由 collision 模块按布局生成，这里只选城里还是殿内那套 */
  function collide(pos: { x: number; z: number }, y: number): void {
    resolveCollide(indoor.active() ? indoor.blockers() : blockers(), pos, y);
  }

  /** 相机避让：落入墙体/建筑缓冲区则视为阻挡（殿内换成室内墙盒，缓冲收到 0.4 米） */
  function camBlocked(x: number, z: number): boolean {
    return indoor.active()
      ? isCamBlocked(indoor.blockers(), x, z, 0.4)
      : isCamBlocked(blockers(), x, z);
  }

  function updatePlayer(dt: number): void {
    const input = readMoveInput(keys, cam.yaw);
    const manualMoving = input.dir.x * input.dir.x + input.dir.z * input.dir.z > 0.001; // dir 是普通 {x,z}，不是 Vector3

    // 进殿 / 截图模式：立刻起身，别让入座状态跨场景残留
    if ((indoor.active() || freeRoam()) && seat.isSeated()) seat.stand();
    const seatEvent =
      indoor.active() || freeRoam()
        ? null
        : seat.update(dt, player.pos.x, player.pos.z, manualMoving || player.speed > 0.25);
    if (seatEvent === 'sit') {
      /* 摆镜 / 停寻路 / 曲牌 HUD 都在调用方（它们要读收藏与 HUD 句柄）；
         这里只负责「已经坐下了」之后的身体。 */
      onSit();
    }

    if (seat.isSeated()) {
      /* 入座：锁步、身体往座位移、转身朝台口，脚抬到第三级台面。
         角色是参数化拼装，没有坐姿骨骼，所以用低机位取景表达"坐下来听"，
         而不是硬掰一个坐姿把腿插进石阶里。 */
      player.speed = 0;
      const settle = 1 - Math.exp(-dt * 4);
      player.pos.x = lerp(player.pos.x, seat.spec.x, settle);
      player.pos.z = lerp(player.pos.z, seat.spec.z, settle);
      player.yaw = turnTowardYaw(player.yaw, seatFace.x, seatFace.z, dt);
      player.pos.y = lerp(player.pos.y, seatY, 1 - Math.exp(-dt * 6));

      const lim = outer - 4;
      player.pos.x = clamp(player.pos.x, -lim, lim);
      player.pos.z = clamp(player.pos.z, -lim, lim);
      collide(player.pos, player.pos.y);

      report(player.pos.x, player.pos.z, player.yaw, player.speed);
      avatar.position.copy(player.pos);
      avatar.rotation.y = player.yaw;
      rig.update(dt, 0);
      return;
    }

    moveDir.set(input.dir.x, 0, input.dir.z);

    // 一按方向键就交还控制权：自动寻路是"省手"，不是"接管"
    if (input.manual) {
      cancelAutoWalk('已切回手动');
    }
    const auto = !input.manual && steerAutoWalk(dt, moveDir);

    const maxSpeed = auto ? AUTO_SPEED : maxSpeedFor(isRunning(keys));
    const moving = moveDir.lengthSq() > 0.001;
    if (moving) moveDir.normalize();

    const targetSpeed = moving ? maxSpeed : 0;
    player.speed = lerp(player.speed, targetSpeed, 1 - Math.exp(-dt * 9));

    if (viewMode() === 'first') {
      /* 第一人称：身体朝向对齐视线。角色是隐藏的，但这个值还要用于转身上报、
         切回第三人称时的站姿——缓动会让刚切回来的一瞬间看到角色慢慢转过肩膀，
         所以这里直接赋值。 */
      player.yaw = wrapYaw(cam.yaw + Math.PI);
    } else if (moving) {
      player.yaw = turnTowardYaw(player.yaw, moveDir.x, moveDir.z, dt);
    }

    const step = player.speed * dt;
    const dx = Math.sin(player.yaw) * step;
    const dz = Math.cos(player.yaw) * step;

    /* 一帧位移拆成 ≤0.1 米的子步再推挤。
     *
     * <p>殿内墙只有 0.4 米厚（半厚 0.25）。走路 7.5 米/秒、疾行 16 米/秒，
     * 帧率一掉到 20 以下（集显实测 14），单帧位移就有 0.4~0.8 米——直接跨过
     * 墙体中心线。推挤是"离哪边近往哪边推"，跨过中线后它反而把人推到墙的
     * <b>另一侧</b>，于是墙"能穿"、人跑出殿外悬在 400 米高空里——两件事是同一个根因。
     * 子步上限 0.1 米（小于半厚的 40%），再怎么掉帧也不会跨过中线。</p>
     */
    const sub = substepsFor(dx, dz);
    for (let i = 0; i < sub; i += 1) {
      const prevX = player.pos.x;
      const prevZ = player.pos.z;
      player.pos.x += dx / sub;
      player.pos.z += dz / sub;

      // 城墙与建筑边界（推挤；freeRoam 为截图/探针用，正常玩法按可行走域）
      if (indoor.active()) {
        /* 殿内不套城池钳位（厅在 z=600，套上会被一帧拖回城外），
           改用室内墙盒推挤。地板高度是厅的局部 0，即驻地 y。 */
        // 带半身宽推挤：只按点推挤会停在墙中心线上，半个身子埋进墙里
        resolveCollide(indoor.blockers(), player.pos, interiorOriginY, PLAYER_RADIUS);
        player.pos.y = interiorOriginY;
      } else {
        if (!freeRoam()) {
          /* 城外玩法区用「城内 + 桥廊 + 农庄」的并集判定（见 walkable.ts）：
             越界先单轴滑行，撞墙推挤后再兜一次，避免被推到河里或坡上。 */
          const next = slideWalkable(prevX, prevZ, player.pos.x, player.pos.z, outer - 4);
          player.pos.x = next.x;
          player.pos.z = next.z;
        }
        collide(player.pos, player.pos.y);
        if (!freeRoam() && !isWalkable(player.pos.x, player.pos.z, outer - 4)) {
          player.pos.x = prevX;
          player.pos.z = prevZ;
        }
        /* 茶楼台阶 / 露台优先，范围外回退地形高度（P4.2 可上楼） */
        player.pos.y = groundHeight(player.pos.x, player.pos.z);
      }
    }

    /* 从殿门走出去 = 出殿。门洞必须没有碰撞盒（否则进不了殿），于是它是厅墙上
       唯一的开口；厅悬在 400 米高空，走出去不接住就是"在空气里跑"。
       按门线兜住：越过门线即走正常的出殿流程（淡出 → 回到进殿前的位置）。 */
    if (indoor.active() && crossedHallDoor(player.pos, indoor.doorSpot())) {
      exitHall();
    }

    // 走不动了就重算/放弃（必须在移动之后再判，否则第一帧就会被误判为卡住）
    if (auto) {
      updateAutoWalkGuard(dt);
    }

    // 世界频道上报（内部按 10Hz 节流；单机模式下只更新本地缓存）
    report(player.pos.x, player.pos.z, player.yaw, player.speed);

    avatar.position.copy(player.pos);
    avatar.rotation.y = player.yaw;

    // 行走动画（姿态由 avatar 模块托管，含呼吸与静止张望）
    rig.update(dt, player.speed);
  }

  function updateCamera(dt: number): void {
    if (freeCam()) return;
    if (viewMode() === 'first') {
      /* 第一人称：机位钉在眼睛上、朝向由 yaw/pitch 给（不做阻尼，见 camera-rig）。
         入座取景那套（抬高机位看戏台）只管第三人称：第一人称里坐着的人就是眼睛的高度。 */
      stepFirstPersonCamera({
        camera,
        player: player.pos,
        cam: { yaw: cam.yaw, pitch: cam.pitch, rise: cam.rise },
        pos: camPos,
        targetPos: camTarget,
      });
      followPos.copy(camera.position);
      followTarget.copy(camTarget);
      return;
    }
    seatBlend += ((seat.isSeated() ? 1 : 0) - seatBlend) * (1 - Math.exp(-dt * 4));
    camView.yaw = cam.yaw;
    camView.pitch = lerp(cam.pitch, SEAT_VIEW.pitch, seatBlend);
    camView.dist = lerp(cam.dist, SEAT_VIEW.dist, seatBlend);
    camView.rise = cam.rise + SEAT_VIEW.rise * seatBlend;
    /* 注视点高度、避让、阻尼逼近与不穿地在 camera-rig.ts（纯计算，有单测）。 */
    stepFollowCamera({
      camera,
      player: player.pos,
      cam: camView,
      indoor: indoor.active(),
      outer,
      blocked: camBlocked,
      // 相机同样站上茶楼露台，避免机位穿进二层楼板
      terrainHeight: groundHeight,
      dt,
      pos: camPos,
      targetPos: camTarget,
    });
    /* 记下这一帧的跟随位姿：退出屏风时按它插值回去。
       不重算一遍是因为 updateCamera 里有一整套相机避让（不穿墙、不入地），
       复刻一份必然出现"两处算法不一致"的经典故障。 */
    followPos.copy(camera.position);
    followTarget.copy(camTarget);
  }

  /**
   * 把相机直接摆到"按当前 cam 参数应有"的位置。
   *
   * <p>进出殿是 400 米的瞬移，不能让相机用 {@code lerp} 飞过去——遮罩只黑 420ms，
   * 而 lerp 收敛要 1 秒以上，遮罩退去时画面还在半空。所以瞬移必须配 snap。</p>
   */
  function snapCamera(): void {
    const pose = snapCameraPose(player.pos, cam);
    camera.position.set(pose.eye.x, pose.eye.y, pose.eye.z);
    camera.lookAt(pose.lookAt.x, pose.lookAt.y, pose.lookAt.z);
  }

  return { updatePlayer, updateCamera, snapCamera };
}

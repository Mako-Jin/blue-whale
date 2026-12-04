/**
 * 殿内外过场（S9）：门槛落点、进出位姿与遮罩节拍（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>进殿是 400 米的瞬移：换一整套世界（室内厅堂 + 室内碰撞 + 搬进来的屏风），
 * 遮罩只黑 420ms。所以位姿必须是"算好了直接摆"，不能靠 lerp 追——这里把
 * 该算的位姿全部做成纯函数，场景层只负责赋值与显隐，既能单测也能复现截图。</p>
 */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface CamPose {
  yaw: number;
  pitch: number;
  dist: number;
  /** 取景点相对玩家眼睛的抬升（截图评审专用，正常玩法恒为 0） */
  rise: number;
}

/** 遮罩全黑时长（毫秒）：淡出、换世界、淡入共用同一拍，连按不会打乱状态 */
export const FADE_MS = 420;

/** 第三人称取景点相对玩家脚下高度的抬升（米） */
export const CAM_EYE_LIFT = 2.4;

/**
 * 进殿后的镜头：室内层高 7 米，pitch 0.28 / dist 4.4 时镜头在 3.4 米高、
 * 离屏风约 9 米，整个公案与屏风都在画面里。
 */
export const INDOOR_CAM = { pitch: 0.28, dist: 4.4 } as const;

/**
 * 门槛离台基外缘的距离（米）。
 *
 * <p>屏风立在台基前 2 米，入殿点若与它重合，E 键（阅卷）与 Enter（入殿）会互相抢；
 * 把门槛退到屏风外 7.5 米，玩家从御道走来先看到"可入殿"，再走近才切到"可阅卷"。</p>
 */
export const ENTRY_GAP = 7.5;

/** 建门槛所需的最小殿信息（PALACES / MAIN_HALL / SIDE_HALLS 都满足） */
export interface HallLike {
  nodeKey: string;
  name: string;
  sub?: string;
  x: number;
  z: number;
  yaw: number;
  collider: { halfZ: number };
  roof: number;
}

export interface HallEntryPoint {
  nodeKey: string;
  name: string;
  sub: string;
  x: number;
  z: number;
  yaw: number;
  accent: number;
}

/** 殿门槛：沿殿门朝向退到台基外 `halfZ + gap` 米处 */
export function hallEntryPoint(hall: HallLike, gap = ENTRY_GAP): HallEntryPoint {
  const offset = hall.collider.halfZ + gap;
  return {
    nodeKey: hall.nodeKey,
    name: hall.name,
    sub: hall.sub ?? '',
    x: hall.x + Math.sin(hall.yaw) * offset,
    z: hall.z + Math.cos(hall.yaw) * offset,
    yaw: hall.yaw,
    accent: hall.roof,
  };
}

/** 一批殿的门槛（顺序即传入顺序） */
export function buildHallEntries(halls: readonly HallLike[], gap = ENTRY_GAP): HallEntryPoint[] {
  return halls.map((hall) => hallEntryPoint(hall, gap));
}

/** 进殿前记下的落脚点：出殿要回到原处，而不是回到"殿门前的某个默认点" */
export interface HallReturnPose {
  x: number;
  z: number;
  yaw: number;
  camYaw: number;
  camPitch: number;
  camDist: number;
}

/** 进殿前记下落脚点与镜头（出殿时原样还原） */
export function rememberHallReturn(
  player: { pos: Vec3; yaw: number },
  cam: CamPose,
): HallReturnPose {
  return {
    x: player.pos.x,
    z: player.pos.z,
    yaw: player.yaw,
    camYaw: cam.yaw,
    camPitch: cam.pitch,
    camDist: cam.dist,
  };
}

export interface HallSpawnPose {
  player: { x: number; y: number; z: number; yaw: number };
  cam: { yaw: number; pitch: number; dist: number };
}

/** 进殿落座：站在室内生成点，镜头绕到玩家背后并改用室内俯角/距离 */
export function hallSpawnPose(
  spawn: { x: number; z: number; yaw: number },
  indoorY: number,
): HallSpawnPose {
  return {
    player: { x: spawn.x, y: indoorY, z: spawn.z, yaw: spawn.yaw },
    cam: { yaw: spawn.yaw + Math.PI, pitch: INDOOR_CAM.pitch, dist: INDOOR_CAM.dist },
  };
}

/** 出殿还原：水平位置与朝向照旧，高度落到该点地形上（殿外地面不是平的） */
export function restoreHallPose(
  ret: HallReturnPose,
  groundY: number,
): {
  player: { x: number; y: number; z: number; yaw: number };
  cam: { yaw: number; pitch: number; dist: number };
} {
  return {
    player: { x: ret.x, y: groundY, z: ret.z, yaw: ret.yaw },
    cam: { yaw: ret.camYaw, pitch: ret.camPitch, dist: ret.camDist },
  };
}

/** 入殿门槛：殿内、过场中、传送中、正贴脸看屏风时都不接 Enter */
export function canEnterHall(state: {
  active: boolean;
  busy: boolean;
  teleporting: boolean;
  screenControlling: boolean;
}): boolean {
  return !state.active && !state.busy && !state.teleporting && !state.screenControlling;
}

/** 出殿门槛：只在殿内且不在过场中放行 */
export function canExitHall(state: { active: boolean; busy: boolean }): boolean {
  return state.active && !state.busy;
}

export interface SnapCameraPose {
  eye: Vec3;
  lookAt: Vec3;
}

/**
 * 按当前 cam 参数算出"应有"的机位与取景点。
 *
 * <p>遮罩只黑 420ms，而 lerp 收敛要 1 秒以上：遮罩退去时画面还在半空，
 * 所以瞬移必须配 snap。</p>
 */
export function snapCameraPose(playerPos: Vec3, cam: CamPose): SnapCameraPose {
  const eyeY = playerPos.y + CAM_EYE_LIFT + cam.rise;
  const cp = Math.cos(cam.pitch);
  return {
    eye: {
      x: playerPos.x + Math.sin(cam.yaw) * cam.dist * cp,
      y: eyeY + Math.sin(cam.pitch) * cam.dist,
      z: playerPos.z + Math.cos(cam.yaw) * cam.dist * cp,
    },
    lookAt: { x: playerPos.x, y: eyeY, z: playerPos.z },
  };
}

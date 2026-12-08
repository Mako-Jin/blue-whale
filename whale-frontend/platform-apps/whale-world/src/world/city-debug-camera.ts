/**
 * 取景 / 相机调试探针（P5.2 第三十八片，自 `city.ts` 抽出，纳入类型检查）。
 *
 * <p>这一批探针是**截图评审与 e2e 的眼睛**：没有它们就只能靠人眼看图猜"这个角度对不对"。
 * 三件事必须分得清：</p>
 * <ul>
 *   <li><b>相机绕点（`cam.yaw/pitch/dist/rise`）</b>是第三人称轨道的参数，不是角色朝向
 *       （`player.yaw`）。搬出去之前这两个 yaw 在同一个闭包里，脚本传错一个也没人拦；</li>
 *   <li><b>自由相机</b>为真时主循环不再接管相机——写错就是"设了机位但下一帧被拉回角色身后"，
 *       只能靠截图发现；</li>
 *   <li><b>射线探针</b>回答"这东西在不在画面里、被谁挡着"，比看截图快得多，但遍历场景时
 *       必须只对 Mesh 求交：Sprite / CSS3DObject 的 `raycast` 会读未初始化的
 *       `matrixWorld`（`Sprite.raycast` 读 `worldPosition`），整个调用直接抛错。</li>
 * </ul>
 *
 * <p>对外只留 `installCameraProbes(target, deps)`：目标对象与全部可变状态都由调用方注入，
 * 所以 node 里能用真 `THREE.PerspectiveCamera` + 普通对象直接断言，不需要 jsdom。</p>
 *
 * <p><b>不改口径</b>：函数名、参数、返回字段与搬出前逐字一致——`e2e/tools/*.mjs`
 * 与截图脚本都在按这些名字取数。</p>
 */

import * as THREE from 'three';
import { clampPitch, wrapYaw, type CameraMode, type OrbitCam } from './orbit';
import { attributeDrawCalls } from './dc-attribution';
import type { ProbeTarget } from './city-debug-render';

/** 第三人称轨道参数 + 取景抬升（`rise` 只有截图评审用，正常玩法恒为 0） */
export interface CameraRig extends OrbitCam {
  rise: number;
}

export interface CameraProbeDeps {
  /** 真相机：`__bwwScreenOf` 要拿它做投影，`__bwwCamera` 读它此刻的世界坐标 */
  camera: THREE.PerspectiveCamera;
  /** 渲染画布：NDC 换回 CSS 像素要它的矩形（全屏 != 客户区，别用 innerWidth） */
  canvas: HTMLElement;
  scene: THREE.Scene;
  /** 与主循环共用的同一个对象：改它就是改镜头，不要复制 */
  cam: CameraRig;
  playerY: () => number;
  /** 地面高度：屏幕投影要把点抬到地面上，否则贴着 y=0 算出来的像素会偏 */
  terrainHeight: (x: number, z: number) => number;
  viewMode: () => CameraMode;
  toggleView: () => void;
  avatarVisible: () => boolean;
  /** 自由相机开关：为真时主循环不再接管相机 */
  setFreeCam: (on: boolean) => void;
}

/** 探针里 `__bwwLookAt` 允许的俯仰下限（比第三人称的 0.05 低，才能平着看匾额） */
const LOOK_AT_PITCH_MIN = -0.6;
/** 探针里 `__bwwLookAt` 允许的俯仰上限（再高就看不到檐下） */
const LOOK_AT_PITCH_MAX = 1.15;
/** 探针给出的机距下限：3 米已经是近肩，再近就穿模 */
const PROBE_DIST_MIN = 3;
/** 射线命中只报前几个：再多也读不过来，只会让输出难扫 */
const RAYCAST_LIMIT = 6;

export function installCameraProbes(target: ProbeTarget, deps: CameraProbeDeps): string[] {
  const probes: Record<string, unknown> = {
    /* 相机世界坐标：屏风翻面按"相机在法线哪一侧"判，e2e 要拿它独立复算。
       第三人称相机在殿前会被建筑碰撞拉近，靠 warp 角色绕不到屏风背面，
       只能读相机实际位置来验。 */
    __bwwCamera: () => ({
      x: deps.camera.position.x,
      y: deps.camera.position.y,
      z: deps.camera.position.z,
    }),
    /* 世界点 → 屏幕像素：e2e 要用真正的鼠标右键（而不是直接调函数）验证事件绑定 */
    __bwwScreenOf: (x: number, z: number) => {
      const projected = new THREE.Vector3(x, deps.terrainHeight(x, z), z).project(deps.camera);
      const rect = deps.canvas.getBoundingClientRect();
      return {
        x: rect.left + ((projected.x + 1) / 2) * rect.width,
        y: rect.top + ((1 - projected.y) / 2) * rect.height,
        front: projected.z < 1,
      };
    },
    /* 取景（视觉合并批4）：把相机环绕点抬到 rise 米，用于评审匾额/屋顶。
       正常操作里的 pitch 是俯角且不许为负，抬高处的构件只能靠这个看。 */
    __bwwLookAt: (yaw: number, pitch: number, dist: number, rise = 0) => {
      deps.cam.yaw = yaw;
      deps.cam.pitch = clamp(pitch, LOOK_AT_PITCH_MIN, LOOK_AT_PITCH_MAX);
      deps.cam.dist = Math.max(PROBE_DIST_MIN, dist);
      deps.cam.rise = rise;
    },
    /* 自由相机：第三人称相机永远把角色放在画面中心，给某座亭子拍特写时
       角色会把屏风整个挡住；截图评审需要"相机就在那里"的能力。
       `__bwwFreeCamOff()` 交还给跟随逻辑。 */
    __bwwFreeCam: (x: number, y: number, z: number, tx: number, ty: number, tz: number) => {
      deps.setFreeCam(true);
      deps.camera.position.set(x, y, z);
      deps.camera.lookAt(tx, ty, tz);
      deps.camera.updateMatrixWorld();
    },
    __bwwFreeCamOff: () => {
      deps.setFreeCam(false);
    },
    /* 射线探针：从相机朝某点打一条线，列出前几个命中物。
       用来回答"这东西到底在不在画面里、被谁挡着"——比看截图快得多。 */
    __bwwRaycast: (x: number, y: number, z: number) => {
      const direction = new THREE.Vector3(x, y, z).sub(deps.camera.position).normalize();
      const raycaster = new THREE.Raycaster(deps.camera.position.clone(), direction);
      /* 只对 Mesh 求交：Sprite / CSS3DObject 的 raycast 会踩到未初始化的
         matrixWorld（Sprite.raycast 读 worldPosition），整个调用直接抛错。 */
      const meshes: THREE.Object3D[] = [];
      deps.scene.traverse((object) => {
        if ((object as THREE.Mesh).isMesh) meshes.push(object);
      });
      return raycaster
        .intersectObjects(meshes, false)
        .slice(0, RAYCAST_LIMIT)
        .map((hit) => `${hit.object.name || hit.object.type}@${hit.distance.toFixed(2)}`);
    },
    /* 定轨道相机：e2e 需要"站在某点、朝某处看"的确定视角，靠拖拽估算角度不可靠。
       注意这里的 yaw 是**相机**绕玩家的方位（cam.yaw），不是角色朝向（player.yaw） */
    __bwwLook: (yaw: number, pitch: number, dist: number) => {
      deps.cam.rise = 0;
      deps.cam.yaw = wrapYaw(yaw);
      if (typeof pitch === 'number') {
        // 夹到当前模式的范围：第一人称允许负俯仰（抬头），第三人称不许钻地
        deps.cam.pitch = clampPitch(pitch, deps.viewMode());
      }
      if (typeof dist === 'number') {
        deps.cam.dist = Math.max(PROBE_DIST_MIN, dist);
      }
    },
    /* 视角模式：外观走查与 e2e 都在用——"切换后到底是第几人称"不该靠猜 */
    __bwwView: () => ({
      mode: deps.viewMode(),
      yaw: Number(deps.cam.yaw.toFixed(3)),
      pitch: Number(deps.cam.pitch.toFixed(3)),
      dist: Number(deps.cam.dist.toFixed(2)),
      avatarVisible: deps.avatarVisible(),
      cameraY: Number(deps.camera.position.y.toFixed(2)),
      playerY: Number(deps.playerY().toFixed(2)),
    }),
    __bwwSetView: (mode: CameraMode) => {
      if (mode !== deps.viewMode()) deps.toggleView();
      return deps.viewMode();
    },
    /**
     * draw call 归因（P5.3 第十四片）：按 three 的剔除逻辑把本帧要画的东西数到
     * 各顶层容器头上。**为什么挂在相机探针里**：判定要真相机的投影矩阵与世界矩阵，
     * 而渲染探针的依赖里没有相机；给 `RenderProbeDeps` 加一个参数就得动 `city.ts`
     * （2454 行预算，加一行要删一行），而这里 scene 与 camera 恰好都在手边。
     *
     * <p>不读 `renderer.info` 的原因见 `dc-attribution.ts`：那是"最后一次 render"的
     * 数，本帧 render 不止一次，隐藏容器读差值的量法会给出「隐藏 npcs 只少 7」这种结果。</p>
     */
    __bwwDrawCalls: () => {
      const res = attributeDrawCalls(deps.scene, deps.camera);
      /* 条目**不截断**：截了之后 `sum(entries) !== total`，而"表能用来下刀"的前提
         正是两者相等。多少条由调用方（e2e）决定打印几个。 */
      return {
        total: res.total,
        tris: res.tris,
        culled: res.culled,
        entries: res.entries,
      };
    },
  };

  for (const [name, probe] of Object.entries(probes)) {
    target[name] = probe;
  }
  return Object.keys(probes);
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

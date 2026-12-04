/**
 * 相机避让（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>第三人称相机要同时躲三样东西：城墙（城外机位越过外墙会被墙挡镜头）、
 * 建筑缓冲盒、以及地面。这里只做「沿视线收距离」这一步，逐步收缩 16 次，
 * 每次按 0.8 收缩；判定用的 {@code blocked} 由调用方给（城里/殿内是两套墙盒）。</p>
 *
 * <p>两条口径容易写反：</p>
 * <ul>
 *   <li>殿内不做「不越外墙」判定——厅在 z=600，套上城池边界会被一帧拖回城外；</li>
 *   <li>殿内视高 1.95 米、城外 2.4 米：厅里要看公案与屏风（屏心 1.9 米），
 *       按城里的高度取景会把屏风顶出画面上沿。</li>
 * </ul>
 */
import * as THREE from 'three';

export interface XZ {
  x: number;
  z: number;
}
export interface CameraPullInOptions {
  /** 相机注视点（玩家位置 + 视高） */
  target: XZ;
  /** 水平环绕角（弧度） */
  yaw: number;
  /** 俯仰角（弧度） */
  pitch: number;
  /** 期望距离 */
  dist: number;
  /** 是否在殿内（殿内不套城墙边界） */
  indoor: boolean;
  /** 外墙半边长（城里用它判断"机位是否还在城内"） */
  outer: number;
  /** 该点是否被墙体/建筑缓冲区挡住 */
  blocked: (x: number, z: number) => boolean;
}

/** 每帧最多收缩几次、每次收缩比例（实测 16 次 ×0.8 足够贴到墙前） */
const PULL_IN_STEPS = 16;
const PULL_IN_FACTOR = 0.8;

/**
 * 求这一帧实际可用的相机距离。
 *
 * @returns 收缩后的距离（未被挡时原样返回 `dist`）
 */
export function pullInCameraDistance(opts: CameraPullInOptions): number {
  const { target, yaw, pitch, indoor, outer } = opts;
  // 玩家在城内时，相机不允许越过外墙；殿内没有外墙，只按室内墙盒避让。
  // 两个分支的退出条件必须分开写，否则厅会被城池边界判成"外面"。
  const targetInside = indoor || Math.max(Math.abs(target.x), Math.abs(target.z)) < outer - 2;
  if (!targetInside) return opts.dist;

  const cp = Math.cos(pitch);
  let d = opts.dist;
  for (let k = 0; k < PULL_IN_STEPS; k++) {
    const px = target.x + Math.sin(yaw) * d * cp;
    const pz = target.z + Math.cos(yaw) * d * cp;
    const outOfCity = indoor ? false : Math.max(Math.abs(px), Math.abs(pz)) >= outer - 2.5;
    if (!opts.blocked(px, pz) && !outOfCity) break;
    d *= PULL_IN_FACTOR;
  }
  return d;
}

/** 注视点高度：殿内 1.95 米、城外 2.4 米，再叠加玩家主观高度补偿。 */
export function cameraEyeHeight(indoor: boolean, rise: number): number {
  return (indoor ? 1.95 : 2.4) + rise;
}

export interface FollowCameraOptions {
  camera: THREE.PerspectiveCamera;
  /** 玩家脚下位置 */
  player: { x: number; y: number; z: number };
  /** 环绕角 / 俯角 / 期望距离 / 取景抬升 */
  cam: { yaw: number; pitch: number; dist: number; rise: number };
  indoor: boolean;
  outer: number;
  blocked: (x: number, z: number) => boolean;
  terrainHeight: (x: number, z: number) => number;
  dt: number;
  /** 复用的机位与注视点（退出屏风时还要读这两份位姿，故由调用方持有） */
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
}

/**
 * 第三人称跟随一帧：算注视点 → 沿视线避让 → 指数阻尼逼近 → 不穿地 → lookAt。
 *
 * <p>阻尼写成 `1 - exp(-dt * 9)` 而不是固定比例：掉帧时不会出现"帧率越低相机越慢"。</p>
 */
export function stepFollowCamera(opts: FollowCameraOptions): void {
  const { camera, player, cam, dt, pos, targetPos } = opts;
  targetPos.set(player.x, player.y + cameraEyeHeight(opts.indoor, cam.rise), player.z);
  const cp = Math.cos(cam.pitch);
  const d = pullInCameraDistance({
    target: targetPos,
    yaw: cam.yaw,
    pitch: cam.pitch,
    dist: cam.dist,
    indoor: opts.indoor,
    outer: opts.outer,
    blocked: opts.blocked,
  });
  pos.set(
    targetPos.x + Math.sin(cam.yaw) * d * cp,
    targetPos.y + Math.sin(cam.pitch) * d,
    targetPos.z + Math.cos(cam.yaw) * d * cp,
  );
  // 不穿地
  const gh = opts.terrainHeight(pos.x, pos.z) + 1.6;
  if (pos.y < gh) pos.y = gh;
  camera.position.lerp(pos, 1 - Math.exp(-dt * 9));
  camera.lookAt(targetPos);
}

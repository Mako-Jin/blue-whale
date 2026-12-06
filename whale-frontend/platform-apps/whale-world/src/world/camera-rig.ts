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

/** 每帧最多收缩几次、每次收缩比例（实机截图调的：16 次 ×0.8 足够贴到墙前） */
const PULL_IN_STEPS = 16;
const PULL_IN_FACTOR = 0.8;

/**
 * 殿内沿视线采样的步长（米）与最近机位。
 *
 * <p>殿内空间窄：主厅 18×14、耳房只有 8×6.5，默认机距 8~9 米必然探出墙外，
 * 所以殿内必须逐步采样，不能只判端点。0.25 米一步在主厅（18 米）是 40 次判定、
 * 墙盒又是 20 来个，一帧几百次 AABB，比原来 16 次收缩略贵但可控。</p>
 */
const INDOOR_STEP = 0.25;
const INDOOR_MIN_DIST = 0.55;

/**
 * 殿内净高上限（interior 的 H=7 米，梁底约 7.0）：相机不许高过它。
 *
 * <p>墙面避让只管 XZ，管不到头顶——按到最大俯角时 9 米机距能把机位抬到 8 米，
 * 穿出平顶就看见屋顶背面和天空，跟"贴地穿墙"是同一类故障。</p>
 */
const INDOOR_CEILING = 6.5;

/**
 * 求这一帧实际可用的相机距离。
 *
 * <p>殿内与城外用两套判定，理由不同：</p>
 * <ul>
 *   <li>城外：建筑是"实心块"，端点落进去就等于穿墙，16 次收缩足够；</li>
 *   <li>殿内：厅堂是几个墙盒围出来的，<b>只判端点会把"视线穿墙、端点落在墙盒之间
 *       的空地"判成通畅</b>——耳房朝北取景时相机能跑到殿后空地，画面里只剩台基背面，
 *       角色被切掉半截。所以殿内改沿视线步进采样，第一个被挡的位置就是上限。</li>
 * </ul>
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
  const at = (d: number) => ({
    x: target.x + Math.sin(yaw) * d * cp,
    z: target.z + Math.cos(yaw) * d * cp,
  });

  if (indoor) {
    const near = at(INDOOR_MIN_DIST);
    if (opts.blocked(near.x, near.z)) return INDOOR_MIN_DIST;
    let d = INDOOR_MIN_DIST;
    for (let nd = INDOOR_MIN_DIST + INDOOR_STEP; nd <= opts.dist; nd += INDOOR_STEP) {
      const p = at(nd);
      if (opts.blocked(p.x, p.z)) return d;
      d = nd;
    }
    return opts.dist;
  }

  let d = opts.dist;
  for (let k = 0; k < PULL_IN_STEPS; k++) {
    const p = at(d);
    const outOfCity = Math.max(Math.abs(p.x), Math.abs(p.z)) >= outer - 2.5;
    if (!opts.blocked(p.x, p.z) && !outOfCity) break;
    d *= PULL_IN_FACTOR;
  }
  return d;
}

/** 注视点高度：殿内 1.95 米、城外 2.4 米，再叠加玩家主观高度补偿。 */
export function cameraEyeHeight(indoor: boolean, rise: number): number {
  return (indoor ? 1.95 : 2.4) + rise;
}

/**
 * 第一人称眼高（米）。
 *
 * <p>比第三人称的"取景高度"（2.4）低 0.78 米：那是为了把匾额/屏心顶进画面上沿
 * 而故意抬高的机位；第一人称要的是"主角眼睛在哪儿"，抬到 2.4 就成俯视了。</p>
 */
export const FIRST_PERSON_EYE = 1.62;

export function firstPersonEyeHeight(rise: number): number {
  return FIRST_PERSON_EYE + rise;
}

export interface FirstPersonOptions {
  camera: THREE.PerspectiveCamera;
  /** 玩家脚下位置 */
  player: { x: number; y: number; z: number };
  /** 环绕角（视角朝向）/ 俯仰角（正 = 低头）/ 取景抬升 */
  cam: { yaw: number; pitch: number; rise: number };
  /** 复用的机位与注视点（退出屏风时还要读这两份位姿，故由调用方持有） */
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
}

/**
 * 第一人称一帧：机位钉在眼睛上，朝向由 yaw/pitch 直接给。
 *
 * <p>两点不能改：</p>
 * <ul>
 *   <li><b>不做阻尼</b>：第三人称的机位阻尼是"镜头跟着角色走"，第一人称若也阻尼，
 *       转身与起步都会拖出半米，像镜头穿在墙里晃；</li>
 *   <li><b>朝向用 yaw 的负向</b>：与 movement.ts 的 forwardOf 同一套口径
 *       （前 = (-sin, -cos)），否则按 W 会朝背后走。</li>
 * </ul>
 */
export function stepFirstPersonCamera(opts: FirstPersonOptions): void {
  const { camera, player, cam, pos, targetPos } = opts;
  pos.set(player.x, player.y + firstPersonEyeHeight(cam.rise), player.z);
  const cp = Math.cos(cam.pitch);
  // 注视点放 10 米外：lookAt 只取方向，远一点就不会被 0.4 米的近裁剪吃掉
  targetPos.set(
    pos.x - Math.sin(cam.yaw) * cp * 10,
    pos.y - Math.sin(cam.pitch) * 10,
    pos.z - Math.cos(cam.yaw) * cp * 10,
  );
  camera.position.copy(pos);
  camera.lookAt(targetPos);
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
  const eye = cameraEyeHeight(opts.indoor, cam.rise);
  targetPos.set(player.x, player.y + eye, player.z);
  const cp = Math.cos(cam.pitch);

  /* 殿内先按天花板压机距，再交给墙面避让：顺序反了会先按 9 米判一遍墙、
     再把机位抬出屋顶。俯角接近 0 时不受这条限制（`sinP` 太小时除出来是几公里）。 */
  let dist = cam.dist;
  if (opts.indoor) {
    const sinP = Math.sin(cam.pitch);
    if (sinP > 0.02) {
      dist = Math.min(dist, Math.max(1.2, (INDOOR_CEILING - eye) / sinP));
    }
  }

  const d = pullInCameraDistance({
    target: targetPos,
    yaw: cam.yaw,
    pitch: cam.pitch,
    dist,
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

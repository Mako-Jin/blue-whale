/**
 * 相机轨道参数（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>拖拽灵敏度、俯仰范围、滚轮变焦范围、R 键复位构图都集中在这里。
 * 抽出来的理由不是"好看"，而是这几条口径都被踩过：</p>
 * <ul>
 *   <li>第三人称俯仰下限不能为 0：平视时相机会陷进玩家肩膀，画面变成后脑勺特写；</li>
 *   <li>第三人称俯仰上限 1.35：再高就变成俯视图，牌坊与匾额全部看不到；</li>
 *   <li><b>第一人称必须放开负俯仰</b>：抬头看屋檐、看匾额、看天，都是负 pitch。
 *       这也是"能不能看到主角眼前"的关键——第三人称永远俯视，看不到天际线；</li>
 *   <li>yaw 不设上限（360° 环视），但要夹到 ±π：长时间拖拽不夹会让浮点数越来越大，
 *       虽然 sin/cos 仍对，但调试探针读出来的角度会变成 37.2 这种没法看的数。</li>
 * </ul>
 */
export type CameraMode = 'third' | 'first';

export interface OrbitCam {
  yaw: number;
  pitch: number;
  dist: number;
}

/** 拖拽灵敏度（像素 → 弧度） */
export const ORBIT_YAW_PER_PX = 0.005;
export const ORBIT_PITCH_PER_PX = 0.0035;
/** 第三人称：平视下限 0.05（再低机位会钻到角色肩线以下） */
export const CAM_PITCH_MIN = 0.05;
export const CAM_PITCH_MAX = 1.35;
/** 第一人称：负值 = 抬头。上下各留 1.15 弧度（约 66°），够看檐角与脚下 */
export const CAM_PITCH_MIN_FIRST = -1.15;
export const CAM_PITCH_MAX_FIRST = 1.15;
/** 滚轮灵敏度（deltaY → 米）与距离范围 */
export const ORBIT_ZOOM_PER_DELTA = 0.014;
/**
 * 第三人称最近机距。
 *
 * <p>原先是 8 米：滚轮拉到最近仍然在"看全景"，想凑近看看主角眼前有什么
 * 根本办不到。收到 3.2 米是"近肩视角"——再近就是后脑勺特写（实机拍过 2.6 米，
 * 头占掉画面三分之一），该切第一人称了。</p>
 */
export const CAM_DIST_MIN = 3.2;
export const CAM_DIST_MAX = 48;

/** 城外的默认构图与殿内的构图（R 键复位用）。 */
export const VIEW_CITY = { pitch: 0.44, dist: 16 };
export const VIEW_INDOOR = { pitch: 0.3, dist: 4.6 };

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** 把 yaw 夹回 (-π, π]：360° 环视照旧，只是别让数值无限增长。 */
export function wrapYaw(yaw: number): number {
  const twoPi = Math.PI * 2;
  let y = yaw % twoPi;
  if (y <= -Math.PI) y += twoPi;
  if (y > Math.PI) y -= twoPi;
  return y;
}

/** 该模式下的俯仰范围。 */
export function pitchRange(mode: CameraMode = 'third'): [number, number] {
  return mode === 'first'
    ? [CAM_PITCH_MIN_FIRST, CAM_PITCH_MAX_FIRST]
    : [CAM_PITCH_MIN, CAM_PITCH_MAX];
}

/** 把 pitch 夹进该模式允许的范围（切模式时也要用：第三人称的 0.05 在第一人称是"微微低头"）。 */
export function clampPitch(pitch: number, mode: CameraMode = 'third'): number {
  const [lo, hi] = pitchRange(mode);
  return clamp(pitch, lo, hi);
}

/**
 * 拖拽后的相机角度。
 *
 * @param dx 水平位移（像素，向右为正）：向右拖 = 视角向右转，yaw 减小
 * @param dy 垂直位移（像素，向下为正）：向下拖 = 抬高机位 / 低头（两种模式同向，
 *           否则切模式后手感会反过来）
 * @param mode 视角模式（决定俯仰范围）
 */
export function orbitDrag(
  cam: OrbitCam,
  dx: number,
  dy: number,
  mode: CameraMode = 'third',
): OrbitCam {
  const [lo, hi] = pitchRange(mode);
  return {
    yaw: wrapYaw(cam.yaw - dx * ORBIT_YAW_PER_PX),
    pitch: clamp(cam.pitch + dy * ORBIT_PITCH_PER_PX, lo, hi),
    dist: cam.dist,
  };
}

/** 滚轮后的相机距离（朝前滚 deltaY<0 → 拉近）。第一人称不用距离，原样返回。 */
export function orbitZoom(cam: OrbitCam, deltaY: number, mode: CameraMode = 'third'): OrbitCam {
  if (mode === 'first') return { ...cam };
  return {
    yaw: cam.yaw,
    pitch: cam.pitch,
    dist: clamp(cam.dist + deltaY * ORBIT_ZOOM_PER_DELTA, CAM_DIST_MIN, CAM_DIST_MAX),
  };
}

/**
 * R 键复位：殿内站到玩家身后看公案，城外回到默认构图。
 *
 * <p>第一人称只复位朝向（yaw 回到角色正前方、俯仰归零），不动距离——
 * 第一人称没有距离这回事，跟着复位成 16 米反而会让切回第三人称时突然拉远。</p>
 */
export function resetView(
  indoor: boolean,
  playerYaw: number,
  mode: CameraMode = 'third',
  dist = mode === 'first' ? CAM_DIST_MIN : indoor ? VIEW_INDOOR.dist : VIEW_CITY.dist,
): OrbitCam {
  if (mode === 'first') {
    return { yaw: wrapYaw(playerYaw + Math.PI), pitch: 0, dist };
  }
  return indoor
    ? { yaw: wrapYaw(playerYaw + Math.PI), pitch: VIEW_INDOOR.pitch, dist }
    : { yaw: 0, pitch: VIEW_CITY.pitch, dist };
}

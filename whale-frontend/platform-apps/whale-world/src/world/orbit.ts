/**
 * 相机轨道参数（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>拖拽灵敏度、俯仰范围、滚轮变焦范围、R 键复位构图都集中在这里。
 * 抽出来的理由不是"好看"，而是这几条口径都被踩过：</p>
 * <ul>
 *   <li>俯仰下限 0.08 而不是 0：平视时相机会陷进玩家肩膀，画面变成后脑勺特写；</li>
 *   <li>俯仰上限 1.15：再高就变成俯视图，牌坊与匾额全部看不到；</li>
 *   <li>殿内复位用 `playerYaw + π`（站玩家身后看公案），不能沿用城外的 yaw=0，
 *       否则每次按 R 都要重新转到屏风正对面。</li>
 * </ul>
 */
export interface OrbitCam {
  yaw: number;
  pitch: number;
  dist: number;
}

/** 拖拽灵敏度（像素 → 弧度） */
export const ORBIT_YAW_PER_PX = 0.005;
export const ORBIT_PITCH_PER_PX = 0.0035;
export const CAM_PITCH_MIN = 0.08;
export const CAM_PITCH_MAX = 1.15;
/** 滚轮灵敏度（deltaY → 米）与距离范围 */
export const ORBIT_ZOOM_PER_DELTA = 0.014;
export const CAM_DIST_MIN = 8;
export const CAM_DIST_MAX = 48;

/** 城外的默认构图与殿内的构图（R 键复位用）。 */
export const VIEW_CITY = { pitch: 0.44, dist: 16 };
export const VIEW_INDOOR = { pitch: 0.3, dist: 4.6 };

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/**
 * 拖拽后的相机角度。
 *
 * @param dx 水平位移（像素，向右为正）：向右拖 = 视角向右转，yaw 减小
 * @param dy 垂直位移（像素，向下为正）：向下拖 = 抬高机位，pitch 增大
 */
export function orbitDrag(cam: OrbitCam, dx: number, dy: number): OrbitCam {
  return {
    yaw: cam.yaw - dx * ORBIT_YAW_PER_PX,
    pitch: clamp(cam.pitch + dy * ORBIT_PITCH_PER_PX, CAM_PITCH_MIN, CAM_PITCH_MAX),
    dist: cam.dist,
  };
}

/** 滚轮后的相机距离（朝前滚 deltaY<0 → 拉近）。 */
export function orbitZoom(cam: OrbitCam, deltaY: number): OrbitCam {
  return {
    yaw: cam.yaw,
    pitch: cam.pitch,
    dist: clamp(cam.dist + deltaY * ORBIT_ZOOM_PER_DELTA, CAM_DIST_MIN, CAM_DIST_MAX),
  };
}

/** R 键复位：殿内站到玩家身后看公案，城外回到默认构图。 */
export function resetView(indoor: boolean, playerYaw: number): OrbitCam {
  return indoor
    ? { yaw: playerYaw + Math.PI, pitch: VIEW_INDOOR.pitch, dist: VIEW_INDOOR.dist }
    : { yaw: 0, pitch: VIEW_CITY.pitch, dist: VIEW_CITY.dist };
}

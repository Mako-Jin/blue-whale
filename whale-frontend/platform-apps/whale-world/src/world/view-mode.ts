/**
 * 视角模式（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>为什么单独成模块：这两条口径都属于"错了不报错、只是手感怪"的那一类——</p>
 * <ul>
 *   <li>切到第一人称必须把朝向对齐到<b>角色正前方</b>（`playerYaw + π`）：
 *       第三人称的 yaw 是"相机在角色哪一侧"，直接搬进第一人称就会变成面壁；</li>
 *   <li>切回第三人称必须把俯仰与机距夹回第三人称的范围：第一人称允许负俯仰（抬头），
 *       带回第三人称就是"机位钻地"。</li>
 * </ul>
 *
 * <p>偏好存本地：切过一次的人下次进场景应该还是那个视角，否则每次都要重按一次 X。</p>
 */
import { CAM_DIST_MIN, clampPitch, type CameraMode, wrapYaw } from './orbit';

/** 本地存储键（值就是 'first' / 'third'，读坏了按 'third'） */
export const VIEW_STORE_KEY = 'bww.view-mode';

export interface ViewCam {
  yaw: number;
  pitch: number;
  dist: number;
}

/** 只依赖 getItem/setItem 的最小存储接口：测试传假实现，隐私模式传 null */
export interface ViewStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStore(): ViewStore | null {
  try {
    return window.localStorage;
  } catch {
    // Safari 隐私模式 / 禁用 Cookie 时连读属性都会抛
    return null;
  }
}

/** 读上次的视角模式；读不到、读坏了都按第三人称。 */
export function readStoredViewMode(store: ViewStore | null = defaultStore()): CameraMode {
  try {
    return store?.getItem(VIEW_STORE_KEY) === 'first' ? 'first' : 'third';
  } catch {
    return 'third';
  }
}

/** 存视角模式；存不下不影响本次切换。 */
export function storeViewMode(mode: CameraMode, store: ViewStore | null = defaultStore()): void {
  try {
    store?.setItem(VIEW_STORE_KEY, mode);
  } catch {
    // 配额满 / 隐私模式：忽略
  }
}

export function oppositeView(mode: CameraMode): CameraMode {
  return mode === 'third' ? 'first' : 'third';
}

/**
 * 切换模式时相机该变成什么样。
 *
 * @param next 目标模式
 * @param playerYaw 角色当前朝向（第一人称要对齐它）
 * @param cam 当前相机参数（第三人称要保留 yaw，只夹俯仰与机距）
 */
export function cameraForModeSwitch(next: CameraMode, playerYaw: number, cam: ViewCam): ViewCam {
  if (next === 'first') {
    return { yaw: wrapYaw(playerYaw + Math.PI), pitch: clampPitch(0, 'first'), dist: cam.dist };
  }
  return {
    yaw: cam.yaw,
    pitch: clampPitch(cam.pitch, 'third'),
    dist: Math.max(cam.dist, CAM_DIST_MIN),
  };
}

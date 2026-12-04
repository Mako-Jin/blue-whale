/**
 * 移动输入映射（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>相机相对方向：按 W 走向"镜头前方"而不是世界 -Z，所以四个方向键最终都要
 * 投到以相机 yaw 为基准的基底上。这里只做这一层映射与速率选取，位移、碰撞、
 * 上报仍由调用方负责，因此可以纯函数单测。</p>
 *
 * <p>方向基底口径（与相机同一套）：</p>
 * <ul>
 *   <li>前 = (-sin(yaw), -cos(yaw))：yaw=0 时朝 -Z（北）；</li>
 *   <li>右 = (cos(yaw), -sin(yaw))：由前顺时针 90° 得来，不能漏负号，
 *       否则 A/D 会左右颠倒。</li>
 * </ul>
 */
import type { XZ } from './proximity';

/** 步行 / 奔跑速率（米/秒）；自动寻路的速率在 autowalk.ts */
export const WALK_SPEED = 7.5;
export const RUN_SPEED = 16;

/** 输入来源：只依赖 has()，键盘集合与测试桩都满足。 */
export interface KeySource {
  has(code: string): boolean;
}

export interface MoveInput {
  /** 归一化前的移动方向（0 向量表示没按方向键） */
  dir: XZ;
  /** 本次是否由玩家手动输入（true 时立刻收回自动寻路控制权） */
  manual: boolean;
}

/** 相机前方的水平基底。 */
export function forwardOf(camYaw: number): XZ {
  return { x: -Math.sin(camYaw), z: -Math.cos(camYaw) };
}

/** 相机右方（前方向顺时针 90°）。 */
export function rightOf(camYaw: number): XZ {
  const f = forwardOf(camYaw);
  return { x: -f.z, z: f.x };
}

/**
 * 读一次方向键。
 *
 * <p>WASD 与方向键等价；未按任何方向键时返回 0 向量且 `manual=false`
 * （此时才允许自动寻路接管）。</p>
 */
export function readMoveInput(keys: KeySource, camYaw: number): MoveInput {
  const f = forwardOf(camYaw);
  const r = rightOf(camYaw);
  let x = 0;
  let z = 0;
  let manual = false;
  if (keys.has('KeyW') || keys.has('ArrowUp')) {
    x += f.x;
    z += f.z;
    manual = true;
  }
  if (keys.has('KeyS') || keys.has('ArrowDown')) {
    x -= f.x;
    z -= f.z;
    manual = true;
  }
  if (keys.has('KeyA') || keys.has('ArrowLeft')) {
    x -= r.x;
    z -= r.z;
    manual = true;
  }
  if (keys.has('KeyD') || keys.has('ArrowRight')) {
    x += r.x;
    z += r.z;
    manual = true;
  }
  return { dir: { x, z }, manual };
}

/** 是否按住加速键（两侧 Shift 都算）。 */
export function isRunning(keys: KeySource): boolean {
  return keys.has('ShiftLeft') || keys.has('ShiftRight');
}

/** 本帧速率：按住加速键跑，否则走（自动寻路的速率由 autowalk.ts 给）。 */
export function maxSpeedFor(running: boolean): number {
  return running ? RUN_SPEED : WALK_SPEED;
}

/**
 * 朝目标方向平滑转身。
 *
 * <p>必须先把角度差折到 (-π, π]：不折的话从 179° 转到 -179° 会绕整整一圈，
 * 表现为角色原地打个旋。</p>
 *
 * @param turnRate 每秒转身强度（实际用 `dt * 12` 封顶到 1）
 */
export function turnTowardYaw(yaw: number, dirX: number, dirZ: number, dt: number): number {
  const target = Math.atan2(dirX, dirZ);
  let diff = target - yaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return yaw + diff * Math.min(1, dt * 12);
}

/**
 * 城池纪年解锁（3D N3a）：霓虹纪要用城印换。
 *
 * <p>为什么门槛放在这里而不是散在 `city.ts` 的判断里：解锁条件是"玩法进度 → 表现层"
 * 的唯一耦合点，写死在场景文件里既没法单测，也容易被后续加纪（星河）时漏掉。
 * 这里只有纯函数：给城印数，回答"能不能换、还差几枚"。</p>
 *
 * <p>两条口径：</p>
 * <ul>
 *   <li><b>古韵恒可用</b>：基准与回退，任何时候都能退回来；</li>
 *   <li><b>参数不绕过门槛、但可以覆盖</b>：`?theme=neon` 是验收/演示通道，绕过城印；
 *       本地偏好则要过门槛——否则改一行 localStorage 就等于通关。</li>
 * </ul>
 */
import type { SceneThemeId } from './scene-theme';

/** 解锁霓虹纪所需城印数：全城 32 枚的四分之一，够走完皇城一圈 */
export const NEON_UNLOCK_STAMPS = 8;

/** 解锁状态（`missing` 为 0 即已解锁） */
export interface EraUnlock {
  unlocked: boolean;
  /** 还差几枚城印 */
  missing: number;
}

/** 把调用方给的城印数收敛成非负整数（存档脏值不该让门槛变形） */
function normalizeStamps(stamps: number): number {
  if (!Number.isFinite(stamps) || stamps <= 0) return 0;
  return Math.floor(stamps);
}

/** 霓虹纪的解锁状态。 */
export function neonUnlock(stamps: number): EraUnlock {
  const got = normalizeStamps(stamps);
  const missing = Math.max(0, NEON_UNLOCK_STAMPS - got);
  return { unlocked: missing === 0, missing };
}

/** 某个纪年是否可用：古韵恒可用，霓虹要看城印。 */
export function isEraUnlocked(id: SceneThemeId, stamps: number): boolean {
  return id === 'classic' ? true : neonUnlock(stamps).unlocked;
}

/**
 * 按 `Y` 该切到哪儿。
 *
 * @param current 当前纪年
 * @param stamps 已收城印数
 * @returns `next` 是切换目标（未解锁时等于当前值），`locked` 表示这次被门槛挡住
 */
export function eraToggleTarget(
  current: SceneThemeId,
  stamps: number,
): { next: SceneThemeId; locked: boolean } {
  if (current === 'neon') return { next: 'classic', locked: false };
  return neonUnlock(stamps).unlocked
    ? { next: 'neon', locked: false }
    : { next: 'classic', locked: true };
}

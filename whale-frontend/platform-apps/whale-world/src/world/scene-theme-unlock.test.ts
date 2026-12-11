/**
 * 纪年解锁门槛（3D N3a）：古韵恒可用、霓虹要 8 枚城印、脏城印数不改变门槛。
 */
import { describe, expect, it } from 'vitest';
import {
  NEON_UNLOCK_STAMPS,
  eraToggleTarget,
  isEraUnlocked,
  neonUnlock,
} from './scene-theme-unlock';

describe('霓虹纪解锁', () => {
  it('差几枚就报几枚，集齐即解锁', () => {
    expect(neonUnlock(0)).toEqual({ unlocked: false, missing: NEON_UNLOCK_STAMPS });
    expect(neonUnlock(3)).toEqual({ unlocked: false, missing: NEON_UNLOCK_STAMPS - 3 });
    expect(neonUnlock(NEON_UNLOCK_STAMPS)).toEqual({ unlocked: true, missing: 0 });
    expect(neonUnlock(99)).toEqual({ unlocked: true, missing: 0 });
  });

  it('脏城印数（负数 / 小数 / NaN）一律按 0 起算，门槛不变形', () => {
    expect(neonUnlock(-4).missing).toBe(NEON_UNLOCK_STAMPS);
    expect(neonUnlock(7.9).missing).toBe(NEON_UNLOCK_STAMPS - 7);
    expect(neonUnlock(Number.NaN).missing).toBe(NEON_UNLOCK_STAMPS);
  });

  it('古韵任何时候都可用，霓虹只看城印', () => {
    expect(isEraUnlocked('classic', 0)).toBe(true);
    expect(isEraUnlocked('neon', NEON_UNLOCK_STAMPS - 1)).toBe(false);
    expect(isEraUnlocked('neon', NEON_UNLOCK_STAMPS)).toBe(true);
  });

  it('按 Y 的目标：未解锁时停在古韵并标记被挡；已解锁往返；霓虹总能退回古韵', () => {
    expect(eraToggleTarget('classic', 0)).toEqual({ next: 'classic', locked: true });
    expect(eraToggleTarget('classic', NEON_UNLOCK_STAMPS)).toEqual({
      next: 'neon',
      locked: false,
    });
    expect(eraToggleTarget('neon', 0)).toEqual({ next: 'classic', locked: false });
  });
});

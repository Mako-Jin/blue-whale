import { describe, expect, it } from 'vitest';
import { formatShowTime, showProgress } from './show-hud';

describe('show-hud 观戏 HUD', () => {
  it('进度归一化并钳在 0..1', () => {
    expect(showProgress(0, 180)).toBe(0);
    expect(showProgress(90, 180)).toBeCloseTo(0.5, 5);
    expect(showProgress(200, 180)).toBe(1);
    expect(showProgress(-3, 180)).toBe(0);
    expect(showProgress(30, 0)).toBe(0);
  });

  it('秒数格式化为 m:ss，负数按 0', () => {
    expect(formatShowTime(0)).toBe('0:00');
    expect(formatShowTime(5)).toBe('0:05');
    expect(formatShowTime(65.9)).toBe('1:05');
    expect(formatShowTime(180)).toBe('3:00');
    expect(formatShowTime(-1)).toBe('0:00');
  });
});

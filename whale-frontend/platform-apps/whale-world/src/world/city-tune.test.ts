/**
 * 集显自适应调档接线层（P5.2 第三十一片）。
 *
 * <p>判定曲线在 quality-tune.test.ts 里逐条覆盖；这里只钉"门"和"落地"：
 * 只在 mid 档且页面可见且开着自动时推进、变档才调用 apply、重开自动时冷却
 * 按真实时间重置（低帧率机器上不该"刚打开就降档"）。</p>
 */
import { describe, expect, it } from 'vitest';
import { TUNE_COOLDOWN_SEC, TUNE_EVAL_SEC } from './quality-tune';
import { TUNE_LEVELS, createCityTune, type CityTuneDeps } from './city-tune';

function harness(overrides: Partial<CityTuneDeps> = {}) {
  const applied: number[] = [];
  let quality = 'mid';
  let hidden = false;
  let now = 10;
  const tune = createCityTune({
    quality: () => quality,
    hidden: () => hidden,
    now: () => now,
    apply: (level) => applied.push(level),
    ...overrides,
  });
  return {
    tune,
    applied,
    setQuality: (q: string) => {
      quality = q;
    },
    setHidden: (v: boolean) => {
      hidden = v;
    },
    setNow: (v: number) => {
      now = v;
    },
  };
}

describe('city-tune 生效门', () => {
  it('mid 档低频一窗后降档并落地', () => {
    const h = harness();
    expect(h.tune.autoTune()).toBe(true);
    h.tune.step(TUNE_EVAL_SEC + 0.1, 10);
    expect(h.applied).toEqual([1]);
    expect(h.tune.level()).toBe(1);
    expect(h.tune.config().scale).toBeLessThan(TUNE_LEVELS[0].scale);
  });

  it('high / low 档不参与自适应；页面不可见时也不推进', () => {
    const high = harness({ quality: () => 'high' });
    high.tune.step(TUNE_EVAL_SEC + 0.1, 10);
    expect(high.applied).toHaveLength(0);

    const low = harness({ quality: () => 'low' });
    low.tune.step(TUNE_EVAL_SEC + 0.1, 10);
    expect(low.applied).toHaveLength(0);

    const hidden = harness({ hidden: () => true });
    hidden.tune.step(TUNE_EVAL_SEC + 0.1, 10);
    expect(hidden.applied).toHaveLength(0);
  });

  it('手动关闭自动后完全不动作', () => {
    const h = harness();
    h.tune.setAutoTune(false);
    h.tune.step(TUNE_EVAL_SEC + 0.1, 10);
    expect(h.applied).toHaveLength(0);
    expect(h.tune.level()).toBe(0);
  });

  it('画质从 mid 切走之后，即使仍开着自动也不再推进', () => {
    const h = harness();
    h.setQuality('high');
    h.tune.step(TUNE_EVAL_SEC + 0.1, 10);
    expect(h.applied).toHaveLength(0);
    h.setQuality('mid');
    h.tune.step(TUNE_EVAL_SEC + 0.1, 10);
    expect(h.applied).toEqual([1]);
  });
});

describe('city-tune 冷却与升降', () => {
  it('冷却期内不再变档；冷却过后连续两窗高帧才升档', () => {
    const h = harness();
    h.tune.step(TUNE_EVAL_SEC + 0.1, 10);
    expect(h.applied).toEqual([1]);

    // 冷却期内即使帧率很高也不升
    h.setNow(10 + TUNE_COOLDOWN_SEC - 1);
    h.tune.step(TUNE_EVAL_SEC + 0.1, 40);
    expect(h.applied).toEqual([1]);

    // 冷却过后第一窗只累计连升，第二窗才升档
    h.setNow(10 + TUNE_COOLDOWN_SEC + 1);
    h.tune.step(TUNE_EVAL_SEC + 0.1, 40);
    expect(h.applied).toEqual([1]);
    h.tune.step(TUNE_EVAL_SEC + 0.1, 40);
    expect(h.applied).toEqual([1, 0]);
  });

  it('重开自动把冷却起点重置到真实时间，不会立刻降档', () => {
    const h = harness();
    h.tune.setAutoTune(false);
    h.setNow(100);
    h.tune.setAutoTune(true);

    // 冷却期内（< 6 秒真实时间）降到 10fps 也不动
    h.setNow(101);
    h.tune.step(TUNE_EVAL_SEC + 0.1, 10);
    expect(h.applied).toHaveLength(0);

    // 冷却过后才降
    h.setNow(100 + TUNE_COOLDOWN_SEC + 1);
    h.tune.step(TUNE_EVAL_SEC + 0.1, 10);
    expect(h.applied).toEqual([1]);
  });
});

import { describe, expect, it } from 'vitest';
import {
  stepQualityTune,
  TUNE_COOLDOWN_SEC,
  TUNE_EVAL_SEC,
  type TuneState,
} from './quality-tune';

const base = (over: Partial<TuneState> = {}): TuneState => ({
  level: 0,
  watch: 0,
  at: 0,
  upStreak: 0,
  maxLevel: 3,
  ...over,
});

/** 推进一个完整评估窗（2.5s），返回落定后的状态。 */
function evalOnce(state: TuneState, fps: number, nowSec: number) {
  return stepQualityTune(state, TUNE_EVAL_SEC, fps, nowSec);
}

describe('quality-tune', () => {
  it('窗口未满 2.5s 不评估，只累计时间', () => {
    const d = stepQualityTune(base(), 1, 10, 100);
    expect(d.change).toBe(0);
    expect(d.state.watch).toBe(1);
    expect(d.state.level).toBe(0);
  });

  it('低于 17fps 且过了冷却才降一档', () => {
    const d = evalOnce(base({ at: 0 }), 12, 100);
    expect(d.change).toBe(1);
    expect(d.state.level).toBe(1);
    // 冷却起点跟着变档时间走
    expect(d.state.at).toBe(100);
  });

  it('冷却期内（6s）不再变档，哪怕一直低帧', () => {
    const first = evalOnce(base({ at: 0 }), 10, 100);
    expect(first.change).toBe(1);
    const second = evalOnce(first.state, 10, 103);
    expect(second.change).toBe(0);
    expect(second.state.level).toBe(1);
    // 窗口照常重置，避免冷却过期后拿旧累计一把评估
    expect(second.state.watch).toBe(0);
    // 冷却过头（>6s）后继续降
    const third = evalOnce(second.state, 10, 100 + TUNE_COOLDOWN_SEC + 1);
    expect(third.change).toBe(1);
    expect(third.state.level).toBe(2);
  });

  it('已到最低画质档就不再降', () => {
    const d = evalOnce(base({ level: 3, at: 0 }), 5, 100);
    expect(d.change).toBe(0);
    expect(d.state.level).toBe(3);
  });

  it('升档要连续两窗 >26fps，中间一窗掉回中区间就清零', () => {
    const s = base({ level: 2, at: 0 });
    const w1 = evalOnce(s, 30, 100);
    expect(w1.change).toBe(0);
    expect(w1.state.upStreak).toBe(1);

    // 第二窗掉到 20fps（中区间）：连升计数清空
    const w2 = evalOnce(w1.state, 20, 103);
    expect(w2.state.upStreak).toBe(0);

    // 重新攒两窗才升
    const w3 = evalOnce(w2.state, 30, 106);
    expect(w3.change).toBe(0);
    const w4 = evalOnce(w3.state, 30, 109);
    expect(w4.change).toBe(-1);
    expect(w4.state.level).toBe(1);
  });

  it('已经在 0 档时高帧不会继续升', () => {
    let s = base({ level: 0, at: 0 });
    s = evalOnce(s, 40, 100).state;
    const d = evalOnce(s, 40, 103);
    expect(d.change).toBe(0);
    expect(d.state.level).toBe(0);
  });

  it('中间区间（17~26fps）视为稳定，不降不升', () => {
    const d = evalOnce(base({ level: 1, at: 0, upStreak: 1 }), 22, 100);
    expect(d.change).toBe(0);
    expect(d.state.level).toBe(1);
    expect(d.state.upStreak).toBe(0);
  });
});

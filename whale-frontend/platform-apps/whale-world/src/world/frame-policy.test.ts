import { describe, expect, it } from 'vitest';
import {
  countFrame,
  createFrameStats,
  createShadowRefresh,
  fpsOf,
  shadowRefreshDue,
  stepFrameDt,
  stepJsMs,
} from './frame-policy';

describe('frame-policy 帧诊断', () => {
  it('初始 60fps 基准、零耗时、零帧数', () => {
    const s = createFrameStats();
    expect(s.frames).toBe(0);
    expect(fpsOf(s)).toBeCloseTo(60, 6);
    expect(s.jsMsEma).toBe(0);
  });

  it('帧数逐帧累加（丢上下文期间也要走）', () => {
    const s = createFrameStats();
    countFrame(s);
    countFrame(s);
    expect(s.frames).toBe(2);
  });

  it('帧间隔按 5% 向新值收敛，非正 dt 不采样', () => {
    const s = createFrameStats(0.02);
    stepFrameDt(s, 0.04);
    expect(s.dtEma).toBeCloseTo(0.02 + (0.04 - 0.02) * 0.05, 9);
    const before = s.dtEma;
    stepFrameDt(s, 0);
    stepFrameDt(s, -1);
    expect(s.dtEma).toBe(before);
  });

  it('fps 取帧间隔 EWMA 的倒数（不是 1/dt 再平均）', () => {
    const s = createFrameStats(0.05);
    expect(fpsOf(s)).toBeCloseTo(20, 6);
  });

  it('JS 段耗时独立收敛', () => {
    const s = createFrameStats();
    stepJsMs(s, 10);
    expect(s.jsMsEma).toBeCloseTo(0.5, 6);
    stepJsMs(s, 10);
    expect(s.jsMsEma).toBeCloseTo(0.975, 6);
  });
});

describe('frame-policy 阴影节流', () => {
  it('不足 0.5 秒且没挪窝就不重渲', () => {
    const s = createShadowRefresh(0, 0, 66);
    expect(shadowRefreshDue(s, 0, 0, 66, 0.3)).toBe(false);
    expect(shadowRefreshDue(s, 0.5, 0, 66, 0.1)).toBe(false);
  });

  it('满 0.5 秒必重渲，并把计时归零', () => {
    const s = createShadowRefresh(0, 0, 66);
    expect(shadowRefreshDue(s, 0, 0, 66, 0.5)).toBe(true);
    expect(s.since).toBe(0);
    expect(shadowRefreshDue(s, 0, 0, 66, 0.2)).toBe(false);
  });

  it('走满 3 米立刻重渲（不用等计时），锚点跟着挪', () => {
    const s = createShadowRefresh(0, 0, 66);
    expect(shadowRefreshDue(s, 0, 0, 69, 0.05)).toBe(true);
    expect(s.anchorZ).toBe(69);
    // 锚点已更新：原地再判不会再触发
    expect(shadowRefreshDue(s, 0, 0, 69, 0.05)).toBe(false);
  });

  it('竖直方向也算位移（保留原 3D 距离口径）', () => {
    const s = createShadowRefresh(0, 0, 66);
    expect(shadowRefreshDue(s, 0, 3, 66, 0.05)).toBe(true);
  });

  it('2.9 米不够（阈值是 3 米）', () => {
    const s = createShadowRefresh(0, 0, 66);
    expect(shadowRefreshDue(s, 2.9, 0, 66, 0.05)).toBe(false);
  });
});

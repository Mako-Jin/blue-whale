import { describe, expect, it } from 'vitest';
import { stepPrecipitation, type PrecipitationState } from './weather-fx';

/** 固定随机源：回收后的撒点位置可预测。 */
const fixed = (v: number) => () => v;

function makeState(
  kind: 'rain' | 'snow',
  positions: number[][],
  vel: number[],
): PrecipitationState {
  return {
    pos: new Float32Array(positions.flat()),
    vel: new Float32Array(vel),
    area: 100,
    height: 50,
    kind,
  };
}

describe('weather-fx', () => {
  it('雨丝按速度系数下落，落到地面以下即回收重撒', () => {
    const state = makeState(
      'rain',
      [
        [0, -5.9, 0],
        [0, 30, 0],
      ],
      [1, 2],
    );

    stepPrecipitation(state, 0.01, 0, fixed(0.5));
    // 第一颗越过了 -6 的地板：回到生成高度并重新撒点（rand 0.5 → 正中）
    expect(state.pos[1]).toBeCloseTo(50, 6);
    expect(state.pos[0]).toBeCloseTo(0, 6);
    expect(state.pos[2]).toBeCloseTo(0, 6);
    // 第二颗按 62 × vel 下落：30 - 62 × 2 × 0.01 = 28.76
    expect(state.pos[4]).toBeCloseTo(28.76, 6);
  });

  it('雨丝受固定横向风，越过右边界后回卷一个池宽', () => {
    const state = makeState('rain', [[49.9, 10, 0]], [1]);

    stepPrecipitation(state, 0.1, 0, fixed(0.5));
    // 49.9 + 0.25 = 50.15 → 越过 50 后回卷成 -49.85（Float32Array 精度到 1e-3 足够）
    expect(state.pos[0]).toBeCloseTo(-49.85, 3);
    expect(state.pos[1]).toBeCloseTo(3.8, 4);
  });

  it('雪花慢落且横向正弦飘动，落点仍在池内', () => {
    const state = makeState('snow', [[0, 10, 0]], [1]);

    stepPrecipitation(state, 1, 0, fixed(0.5));
    // 相位 0：x 不飘（sin 0），z 向前飘 cos 0 × 4.5
    expect(state.pos[0]).toBeCloseTo(0, 6);
    expect(state.pos[2]).toBeCloseTo(4.5, 6);
    // 下落只有 5.2 m/s，一秒钟只掉五米出头
    expect(state.pos[1]).toBeCloseTo(4.8, 6);

    // 同样的 dt，雨掉得快得多
    const rain = makeState('rain', [[0, 10, 0]], [1]);
    stepPrecipitation(rain, 0.1, 0, fixed(0.5));
    expect(rain.pos[1]).toBeCloseTo(3.8, 6);
    expect(rain.pos[1]).toBeLessThan(10 - 5.2 * 0.1);
  });

  it('雪花触底同样回收，且不会累积到池外', () => {
    const state = makeState('snow', [[0, -6.1, 0]], [1]);

    stepPrecipitation(state, 0.016, 0.5, fixed(1));
    expect(state.pos[1]).toBeCloseTo(50, 6);
    expect(Math.abs(state.pos[0])).toBeLessThanOrEqual(50);
    expect(Math.abs(state.pos[2])).toBeLessThanOrEqual(50);
  });
});

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  CLASSIC_SKY_PALETTE,
  SEASON_GROUND_TINT,
  createSkyFrame,
  computeSky,
  crownColor,
  stepWeatherMix,
  type SkyPalette,
} from './climate';

const CLEAR = [1, 0, 0, 0];

describe('climate', () => {
  it('正午日高、子夜空转：昼夜系数与星空/月光的取值边界', () => {
    const frame = createSkyFrame();

    computeSky(frame, { time: 0.5, weatherMix: CLEAR });
    expect(frame.sunDir.y).toBeGreaterThan(0.9);
    expect(frame.dayF).toBeCloseTo(1, 6);
    expect(frame.duskF).toBeCloseTo(0, 6);
    expect(frame.sunIntensity).toBeCloseTo(2.5, 6);
    expect(frame.starsOpacity).toBe(0);
    expect(frame.lanternOn).toBeCloseTo(0, 6);
    expect(frame.envSunIntensity).toBe(1);
    expect(frame.envStars).toBe(0);

    computeSky(frame, { time: 0, weatherMix: CLEAR });
    expect(frame.sunDir.y).toBeLessThan(-0.95);
    expect(frame.dayF).toBe(0);
    expect(frame.sunIntensity).toBeCloseTo(0.05, 6);
    expect(frame.starsOpacity).toBeCloseTo(0.95, 6);
    expect(frame.lanternOn).toBeCloseTo(1, 6);
    expect(frame.moonIntensity).toBeCloseTo(0.78, 6);
    // 夜间 env 换月亮方向：与太阳（在地下）反向，才能在天空里看到月盘
    expect(frame.envSunDir.y).toBeGreaterThan(0.9);
    expect(frame.envSunIntensity).toBeCloseTo(0.15, 6);
    expect(frame.envStars).toBeCloseTo(0.95, 6);
  });

  it('传入调色盘只换色不改插值：自定义天顶/地平线在正午原样落地', () => {
    const neon: SkyPalette = {
      ...CLASSIC_SKY_PALETTE,
      dayTop: new THREE.Color(0x061428),
      dayBot: new THREE.Color(0x0e3a52),
      bloomNight: 0.55,
    };
    const frame = createSkyFrame();

    computeSky(frame, { time: 0.5, weatherMix: CLEAR }, neon);
    expect(frame.top.getHex()).toBe(0x061428);
    expect(frame.horizon.getHex()).toBe(0x0e3a52);

    // 夜间泛光端点同样由调色盘给，而不是写死在插值里
    computeSky(frame, { time: 0, weatherMix: CLEAR }, neon);
    expect(frame.bloom).toBeCloseTo(0.55, 6);
  });

  it('黄昏：日角贴地平线时黄昏系数见顶，阴影染色与太阳色偏暖紫', () => {
    const frame = createSkyFrame();
    computeSky(frame, { time: 0.25, weatherMix: CLEAR });

    expect(frame.sunDir.y).toBeCloseTo(0, 6);
    expect(frame.duskF).toBeCloseTo(1, 6);
    expect(frame.dayF).toBeLessThan(0.1);
    expect(frame.tintBlend).toBeCloseTo(0.3, 6);

    // 与手动 lerp 的期望值一致（阴影色 = 底色向黄昏紫走 60%）
    const expected = new THREE.Color(0x1a2440).lerp(new THREE.Color(0x2a1f3e), 0.6);
    expect(frame.shadowTint.getHex()).toBe(expected.getHex());
    // 太阳色被黄昏橙占主导：红分量显著高于蓝
    expect(frame.sunColor.r).toBeGreaterThan(frame.sunColor.b);
  });

  it('天象越重，雾越浓、云越厚、星越暗', () => {
    // 快照对象是复用的，逐次取值必须立刻落到标量上（否则三次读到的是最后一次）
    const frame = createSkyFrame();
    const snapshot = (weatherMix: number[]) => {
      const f = computeSky(frame, { time: 0.4, weatherMix });
      return { density: f.fogDensity, cloud: f.cloud, haze: f.haze };
    };

    const clear = snapshot([1, 0, 0, 0]);
    const rain = snapshot([0, 1, 0, 0]);
    const snow = snapshot([0, 0, 1, 0]);
    expect(clear.haze).toBe(0);
    expect(rain.density).toBeGreaterThan(clear.density);
    expect(rain.cloud).toBeGreaterThan(clear.cloud);
    expect(snow.density).toBeGreaterThan(clear.density);
    expect(snow.density).toBeLessThan(rain.density);

    // 雾天：浓度顶格，星空被压掉九成
    computeSky(frame, { time: 0, weatherMix: [0, 0, 0, 1] });
    expect(frame.fogDensity).toBeCloseTo(0.0052, 6);
    expect(frame.starsOpacity).toBeCloseTo(0.95 * 0.1, 6);
  });

  it('天象权重按指数收敛到目标档位，且与帧率无关', () => {
    const mix = [1, 0, 0, 0];
    stepWeatherMix(mix, 1, 0);
    expect(mix).toEqual([1, 0, 0, 0]);

    stepWeatherMix(mix, 1, 1);
    expect(mix[1]).toBeCloseTo(1 - Math.exp(-2.2), 6);
    expect(mix[0]).toBeCloseTo(Math.exp(-2.2), 6);
    expect(mix[3]).toBe(0);

    // 拆成两个半秒与一个整秒结果相同：收敛按真实时长算，不按帧数
    const split = [1, 0, 0, 0];
    stepWeatherMix(split, 1, 0.5);
    stepWeatherMix(split, 1, 0.5);
    expect(split[1]).toBeCloseTo(mix[1], 6);

    for (let i = 0; i < 60; i++) stepWeatherMix(mix, 1, 0.1);
    expect(mix[1]).toBeGreaterThan(0.99);
    expect(mix[0]).toBeLessThan(0.01);
  });

  it('树冠逐株色差确定可复现，且幅度克制', () => {
    const base = new THREE.Color(0x6f9a4a);
    const a = crownColor(base, 7, new THREE.Color());
    const b = crownColor(base, 7, new THREE.Color());
    const c = crownColor(base, 8, new THREE.Color());

    expect(a.getHex()).toBe(b.getHex());
    expect(a.getHex()).not.toBe(c.getHex());
    // 基色本身不被修改
    expect(base.getHex()).toBe(0x6f9a4a);

    const baseHsl = base.getHSL({ h: 0, s: 0, l: 0 });
    for (const idx of [3, 8, 21, 55]) {
      const hsl = { h: 0, s: 0, l: 0 };
      crownColor(base, idx, new THREE.Color()).getHSL(hsl);
      expect(Math.abs(hsl.l - baseHsl.l)).toBeLessThanOrEqual(0.0501);
      expect(Math.abs(hsl.s - baseHsl.s)).toBeLessThanOrEqual(0.0451);
    }
    expect(SEASON_GROUND_TINT).toHaveLength(4);
  });
});

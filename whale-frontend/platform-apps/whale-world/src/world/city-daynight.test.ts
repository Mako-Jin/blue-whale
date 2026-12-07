/**
 * 昼夜 / 天气应用层（P5.2 第二十一片）。
 *
 * <p>这里断言的不是「数值算得对不对」（那是 climate.test.ts 的事），而是
 * 「快照有没有落到每一个该落的句柄上」：灯笼变色、灯柱自发光、门楼檐灯的远近
 * 开关、PMREM 重烘节流。这些漏一个，画面就会是「天黑了但柱子还亮」那种错。</p>
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { LANTERN_BASE_COLOR, LANTERN_LIT_COLOR, computeSky, createSkyFrame } from './climate';
import type { SceneEnv } from './env';
import type { SkyState } from './env-sky';
import type { PostFx } from './postfx';
import {
  GATE_LAMP_HEIGHT,
  GATE_LAMP_LUX,
  GATE_LAMP_OFFSET,
  GATE_LAMP_REACH,
  createCityDayNight,
  pickGateLamp,
  type CityDayNightDeps,
} from './city-daynight';

const NOON = 0.5;
const MIDNIGHT = 0;

/** 参考实现：直接算一帧快照，用来对照应用层写出去的值 */
function expected(time: number, weatherMix = [1, 0, 0, 0]) {
  return computeSky(createSkyFrame(), { time, weatherMix });
}

function harness(overrides: Partial<CityDayNightDeps> = {}) {
  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(0x0c1a26, 0.0022);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(12, 4, -8);

  const sunLight = new THREE.DirectionalLight();
  const moonLight = new THREE.DirectionalLight();
  const hemi = new THREE.HemisphereLight();
  const lantern = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const lanternGlow = new THREE.MeshBasicMaterial({ transparent: true });
  const gateLight = new THREE.PointLight();
  const gateAnchors = [
    { x: 0, z: 100, yaw: 0 },
    { x: 100, z: 0, yaw: Math.PI / 2 },
  ];

  const lamps: number[] = [];
  const horizon: THREE.Color[] = [];
  const sun: Array<{ dir: THREE.Vector3; color: THREE.Color; intensity: number }> = [];
  const skyStates: SkyState[] = [];
  const blur: Array<{ bloom: number; vignette: number; blend: number }> = [];
  let envBakes = 0;

  const envTexture = new THREE.Texture();
  const env = {
    texture: envTexture,
    update: (state: SkyState) => {
      envBakes += 1;
      skyStates.push(state);
      return envTexture;
    },
    dispose: () => undefined,
  } as SceneEnv;

  const postfx = {
    render: () => undefined,
    setSize: () => undefined,
    setBloom: (bloom: number) => {
      blur.push({ bloom, vignette: 0, blend: 0 });
    },
    setTint: (_s: THREE.Color, _h: THREE.Color, blend: number) => {
      const last = blur[blur.length - 1];
      if (last) last.blend = blend;
    },
    setVignette: (vignette: number) => {
      const last = blur[blur.length - 1];
      if (last) last.vignette = vignette;
    },
    setAntialias: () => undefined,
    setBloomEnabled: () => undefined,
    dispose: () => undefined,
  } as PostFx;

  let now = 0;
  let interval = 6;

  const deps: CityDayNightDeps = {
    input: { time: NOON, weather: 0, weatherMix: [1, 0, 0, 0] },
    sunDir: new THREE.Vector3(),
    scene,
    fog,
    camera,
    playerPos: new THREE.Vector3(0, 0, 0),
    sunLight,
    moonLight,
    hemi,
    lantern,
    lanternGlow,
    lamps: { setNight: (v: number) => lamps.push(v) },
    gateAnchors,
    gateLight,
    water: {
      setHorizon: (c: THREE.Color) => horizon.push(c.clone()),
      setSun: (dir: THREE.Vector3, color: THREE.Color, intensity: number) =>
        sun.push({ dir: dir.clone(), color: color.clone(), intensity }),
    },
    sky: {
      mesh: new THREE.Mesh(),
      update: (state: SkyState) => skyStates.push(state),
      tick: () => undefined,
    },
    postfx,
    env,
    envIntervalSec: () => interval,
    now: () => now,
    weatherFx: { update: () => undefined },
    ...overrides,
  };

  const dayNight = createCityDayNight(deps);
  return {
    deps,
    dayNight,
    scene,
    fog,
    camera,
    sunLight,
    moonLight,
    hemi,
    lantern,
    lanternGlow,
    gateLight,
    lamps,
    horizon,
    sun,
    skyStates,
    blur,
    envBakes: () => envBakes,
    advance: (sec: number) => {
      now += sec;
    },
    setInterval: (sec: number) => {
      interval = sec;
    },
  };
}

describe('city-daynight 门楼檐灯落位', () => {
  it('取最近的门楼，挂点在门楼中轴外 7 米', () => {
    const anchors = [
      { x: 0, z: 100, yaw: 0 },
      { x: 100, z: 0, yaw: Math.PI / 2 },
    ];
    /* 贴着东门（yaw=π/2 把局部 +Z 转到 +X，即朝城外） */
    const spot = pickGateLamp(anchors, { x: 96, z: 0 });
    expect(spot).not.toBeNull();
    expect(spot!.x).toBeCloseTo(100 + GATE_LAMP_OFFSET, 6);
    expect(spot!.z).toBeCloseTo(0, 6);

    const south = pickGateLamp(anchors, { x: 0, z: 60 });
    expect(south!.x).toBeCloseTo(0, 6);
    expect(south!.z).toBeCloseTo(100 + GATE_LAMP_OFFSET, 6);
  });

  it('距离衰减线性、到 50 米归零即熄灭', () => {
    const anchors = [{ x: 0, z: 0, yaw: 0 }];
    expect(pickGateLamp(anchors, { x: 0, z: 0 })!.falloff).toBeCloseTo(1, 6);
    expect(pickGateLamp(anchors, { x: 0, z: GATE_LAMP_REACH / 2 })!.falloff).toBeCloseTo(
      0.5,
      6,
    );
    /* 边界取 >=：正好 50 米也不点，否则会在临界处闪一下 */
    expect(pickGateLamp(anchors, { x: 0, z: GATE_LAMP_REACH })).toBeNull();
    expect(pickGateLamp(anchors, { x: 0, z: GATE_LAMP_REACH + 1 })).toBeNull();
    expect(pickGateLamp([], { x: 0, z: 0 })).toBeNull();
  });
});

describe('city-daynight 快照应用', () => {
  it('太阳方向写回、日月与半球光跟着快照走', () => {
    const h = harness();
    h.dayNight.updateSky();
    const f = expected(NOON);

    expect(h.deps.sunDir.distanceTo(f.sunDir)).toBeLessThan(1e-9);
    expect(h.sunLight.intensity).toBeCloseTo(f.sunIntensity, 9);
    expect(h.sunLight.color.getHex()).toBe(f.sunColor.getHex());
    expect(h.moonLight.intensity).toBeCloseTo(f.moonIntensity, 9);
    expect(h.hemi.intensity).toBeCloseTo(f.hemiIntensity, 9);
    expect(h.hemi.color.getHex()).toBe(f.hemiColor.getHex());
    expect(h.fog.color.getHex()).toBe(f.fogColor.getHex());
    expect(h.fog.density).toBeCloseTo(f.fogDensity, 9);
    /* 月亮挂在太阳的反方向 220 米处：不这么放，夜里影子的方向会和月盘不一致 */
    expect(h.moonLight.position.length()).toBeCloseTo(220, 6);
  });

  it('正午灯笼回到基色、灯柱自发光按 lanternOn 同步', () => {
    const h = harness();
    h.dayNight.updateSky();

    const noon = expected(NOON);
    expect(h.lantern.color.getHex()).toBe(LANTERN_BASE_COLOR);
    expect(h.lamps).toEqual([noon.lanternOn]);
    expect(h.gateLight.intensity).toBe(0); // 正午檐灯不点
  });

  it('子夜灯笼点亮、门楼檐灯随距离给强度', () => {
    const h = harness();
    h.deps.input.time = MIDNIGHT;
    h.deps.playerPos.set(0, 0, 40); // 南门 60 米外 → 先确认熄灭
    h.dayNight.updateSky();
    expect(h.lantern.color.getHex()).toBe(LANTERN_LIT_COLOR);
    expect(h.lamps[h.lamps.length - 1]).toBeCloseTo(1, 6);
    expect(h.gateLight.intensity).toBe(0);

    /* 走近南门 130 → 距离 30，衰减 0.4 */
    h.deps.playerPos.set(0, 0, 130);
    h.dayNight.updateSky();
    expect(h.gateLight.position.y).toBeCloseTo(GATE_LAMP_HEIGHT, 6);
    expect(h.gateLight.position.z).toBeCloseTo(100 + GATE_LAMP_OFFSET, 6);
    expect(h.gateLight.intensity).toBeCloseTo(GATE_LAMP_LUX * 0.4, 6);
  });

  it('水面拿到的地平线色与日月参数与天空同源', () => {
    const h = harness();
    h.dayNight.updateSky();
    const f = expected(NOON);

    expect(h.horizon[0].getHex()).toBe(f.horizon.getHex());
    const s = h.sun[h.sun.length - 1];
    expect(s.dir.distanceTo(f.envSunDir)).toBeLessThan(1e-9);
    expect(s.color.getHex()).toBe(f.envSunColor.getHex());
    expect(s.intensity).toBeCloseTo(f.envSunIntensity, 9);
  });

  it('天空穹顶跟着相机走，envState 云与星空字段来自快照', () => {
    const h = harness();
    h.dayNight.updateSky();
    const f = expected(NOON);

    expect(h.deps.sky.mesh.position.equals(h.camera.position)).toBe(true);
    const state = h.skyStates[h.skyStates.length - 1];
    expect(state.top.getHex()).toBe(f.top.getHex());
    expect(state.cloud).toBeCloseTo(f.cloud, 9);
    expect(state.stars).toBeCloseTo(f.envStars, 9);
    expect(state.cloudLight).toBe(f.cloudLight.getHex());
  });

  it('PMREM 重烘按间隔节流，env 为 null（low 档）时跳过', () => {
    const h = harness();
    h.dayNight.updateSky();
    expect(h.envBakes()).toBe(1);
    expect(h.scene.environment).toBe(h.deps.env!.texture);

    /* 同一个时钟再跑一帧：不重烘（PMREM 是 GPU 瞬时尖峰） */
    h.dayNight.updateSky();
    expect(h.envBakes()).toBe(1);

    /* 过了间隔才重烘；降档拉长间隔后同样要等更久 */
    h.advance(6.5);
    h.dayNight.updateSky();
    expect(h.envBakes()).toBe(2);

    h.setInterval(12);
    h.advance(6.5);
    h.dayNight.updateSky();
    expect(h.envBakes()).toBe(2);
    h.advance(6);
    h.dayNight.updateSky();
    expect(h.envBakes()).toBe(3);

    const low = harness({ env: null });
    expect(() => low.dayNight.updateSky()).not.toThrow();
    expect(low.envBakes()).toBe(0);
  });
});

describe('city-daynight 天气推进', () => {
  it('推进雨权重并把湿度交给粒子，返回雨量供 NPC 撑伞', () => {
    const calls: Array<{ dt: number; wet: number; snow: number; elapsed: number }> = [];
    const h = harness({
      input: { time: NOON, weather: 1, weatherMix: [1, 0, 0, 0] },
      weatherFx: {
        update: (dt, wet, snow, _camera, elapsed) => calls.push({ dt, wet, snow, elapsed }),
      },
    });

    const wet = h.dayNight.updateWeather(0.25);
    expect(wet).toBeCloseTo(h.deps.input.weatherMix[1], 9);
    expect(wet).toBeGreaterThan(0);
    expect(h.deps.input.weatherMix[1]).toBeGreaterThan(0);
    expect(calls).toHaveLength(1);
    expect(calls[0].dt).toBeCloseTo(0.25, 9);
    expect(calls[0].wet).toBeCloseTo(wet, 9);
    expect(calls[0].snow).toBeCloseTo(h.deps.input.weatherMix[2], 9);
  });
});

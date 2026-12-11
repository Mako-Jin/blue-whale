/**
 * 昼夜与天气的「应用层」（Phase 5.2 第二十一片，自 city.ts 抽出，纳入类型检查）。
 *
 * <p>数值全在 climate.ts（日角、天光色、雾浓度、云量、星空强度，都是纯函数，
 * 有单测）。这里只回答一个问题：一帧快照该写到哪些对象上——日月平行光、半球光、
 * 场景雾、灯笼与灯柱、门楼檐灯、水面、可见天空、后处理染色、PMREM 环境贴图。</p>
 *
 * <p>搬到哪儿都有「不这么写就出错」的理由，注释写在各段里。最典型的是太阳灯
 * 位置：只在阴影更新帧同步（调用方节流），这里若每帧跟着快照挪灯却不重渲阴影
 * 贴图，影子就会和灯位错开。</p>
 */

import * as THREE from 'three';
import {
  LANTERN_BASE_COLOR,
  LANTERN_LIT_COLOR,
  computeSky,
  createSkyFrame,
  stepWeatherMix,
  type SkyFrame,
  type SkyInput,
  type SkyPalette,
} from './climate';
import type { SceneEnv } from './env';
import type { Sky, SkyState } from './env-sky';
import type { PostFx } from './postfx';

/** 门楼锚点（与 city-fortifications 的 `gateAnchors` 同形） */
export interface GateLampAnchor {
  x: number;
  z: number;
  yaw: number;
}

/** 檐灯照射半径（米）：再远就照不到城台立面，白点一盏 */
export const GATE_LAMP_REACH = 50;

/** 檐灯挂点：门楼中轴外 7 米，城台立面、匾额、门洞上沿都在照射角内 */
export const GATE_LAMP_OFFSET = 7;

/** 檐灯挂点高度（米） */
export const GATE_LAMP_HEIGHT = 13;

/** 檐灯满亮强度：一盏压过光池又不把门洞打过曝 */
export const GATE_LAMP_LUX = 120;

/** 檐灯挂点与距离衰减 */
export interface GateLampSpot {
  x: number;
  z: number;
  /** 0..1，越近越亮；到 {@link GATE_LAMP_REACH} 处归零 */
  falloff: number;
}

/**
 * 取离玩家最近的门楼檐灯挂点（纯函数，有单测）。
 *
 * <p>返回 null 表示 50 米内没有门楼——此时檐灯必须熄灭，否则上一帧的灯会留在
 * 城外某座门楼上照着一片空气。</p>
 */
export function pickGateLamp(
  anchors: readonly GateLampAnchor[],
  pos: { x: number; z: number },
): GateLampSpot | null {
  let best: GateLampAnchor | null = null;
  let bestD2 = Infinity;
  for (const a of anchors) {
    const d2 = (a.x - pos.x) ** 2 + (a.z - pos.z) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = a;
    }
  }
  if (!best) return null;
  const d = Math.sqrt(bestD2);
  if (d >= GATE_LAMP_REACH) return null;
  return {
    x: best.x + Math.sin(best.yaw) * GATE_LAMP_OFFSET,
    z: best.z + Math.cos(best.yaw) * GATE_LAMP_OFFSET,
    falloff: Math.max(0, Math.min(1, 1 - d / GATE_LAMP_REACH)),
  };
}

/** 时相输入：城市的 `world` 对象可直接传（比 {@link SkyInput} 多一个天象下标） */
export interface DayNightInput extends SkyInput {
  /** 当前天象：0 晴 1 雨 2 雪 3 雾 */
  weather: number;
  /** 四档天象权重（逐帧被 {@link stepWeatherMix} 推进） */
  weatherMix: number[];
}

/** 水面需要的一小撮能力（`createCityWater` 的句柄可直接传） */
export interface DayNightWater {
  setHorizon: (color: THREE.Color) => void;
  setSun: (dir: THREE.Vector3, color: THREE.Color, intensity: number) => void;
}

/** 天气粒子需要的一小撮能力（`createWeatherFx` 的句柄可直接传） */
export interface DayNightWeatherFx {
  update: (
    dt: number,
    wet: number,
    snowAmount: number,
    camera: THREE.Camera,
    elapsed: number,
  ) => void;
}

export interface CityDayNightDeps {
  /** 时相输入（城市的 `world`） */
  input: DayNightInput;
  /** 写回太阳方向：阴影节流块用它摆平行光 */
  sunDir: THREE.Vector3;
  scene: THREE.Scene;
  fog: THREE.FogExp2;
  camera: THREE.Camera;
  /** 玩家位置：檐灯取最近门楼 */
  playerPos: THREE.Vector3;
  sunLight: THREE.DirectionalLight;
  moonLight: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  /** 灯笼纸罩（共享材质）：昼夜变色就改这一份 */
  lantern: THREE.MeshBasicMaterial;
  lanternGlow: THREE.MeshBasicMaterial;
  /** 灯场：地面光池 + 灯柱自发光 */
  lamps: { setNight(amount: number): void };
  gateAnchors: readonly GateLampAnchor[];
  gateLight: THREE.PointLight;
  water: DayNightWater;
  sky: Sky;
  postfx: PostFx;
  /** PMREM 环境贴图（low 档为 null，跳过重烘） */
  env: SceneEnv | null;
  /** 重烘间隔（秒）：集显自适应当场改档，所以是 getter 而不是值 */
  envIntervalSec: () => number;
  /** 场景时钟（秒） */
  now: () => number;
  weatherFx: DayNightWeatherFx;
  /**
   * 天光调色盘：场景主题（古韵 / 霓虹）只换这张表，缺省古韵。
   *
   * <p>传的是一份**可变**对象（`scene-theme-apply` 逐帧插值同一份），所以这里
   * 每帧读它即可拿到过渡中的中间值，不需要重建快照。</p>
   */
  skyPalette?: SkyPalette;
  /** 后处理高光染色；缺省古韵暖金。同样逐帧被主题控制器插值 */
  highTint?: THREE.Color;
  /** 灯笼纸罩两色（未点亮 / 点亮）；缺省古韵两色。逐帧被主题控制器插值 */
  lanternBase?: THREE.Color;
  lanternLit?: THREE.Color;
}

export interface CityDayNight {
  /** 把一帧天空快照搬到灯光 / 雾 / 灯笼 / 水面 / 天空 / 后处理 / PMREM env */
  updateSky: () => void;
  /** 推进雨雪权重并让粒子跟相机走；返回雨权重（NPC 撑伞等下游要用） */
  updateWeather: (dt: number) => number;
}

/**
 * 建昼夜 / 天气应用层。
 *
 * <p>快照、染色色与 envState 都是整场复用的一份对象：逐帧 new Color 会在
 * 集显上稳定掉帧，也会让 GC 尖峰和阴影重烘撞在一起。</p>
 */
export function createCityDayNight(deps: CityDayNightDeps): CityDayNight {
  const frame: SkyFrame = createSkyFrame();
  const lanternBase = new THREE.Color(LANTERN_BASE_COLOR);
  const lanternLit = new THREE.Color(LANTERN_LIT_COLOR);
  /* 后处理昼夜风味：值逐帧写入（复用预分配对象，避免每帧 new） */
  const gradeShadowTint = new THREE.Color(0x1a2440);
  const gradeHighTint = new THREE.Color(0xffd2a0);
  /* env 烘焙节流：连续昼夜 150s/天，PMREM 每帧烘不可能——mid 档每 6s 一次
   * （一天 25 次），太阳走约 14°，环境光随昼夜平滑过渡足够；集显自适应降档后
   * 拉长到 10-18s（PMREM fromScene 是 GPU 瞬时尖峰，每次都能顶掉好几帧）。 */
  let lastEnvAt = -1e9;
  const envState: SkyState = {
    top: new THREE.Color(),
    horizon: new THREE.Color(),
    ground: new THREE.Color(),
    sunDir: new THREE.Vector3(),
    sunColor: new THREE.Color(),
    sunIntensity: 1,
    haze: 0,
    stars: 0,
  };

  const updateSky = (): void => {
    const f = computeSky(frame, deps.input, deps.skyPalette);
    deps.sunDir.copy(f.sunDir);

    /* 平行光方向由 position→target 决定：位置只在阴影更新帧同步（调用方的节流
       块）——若每帧移动灯光却不重渲阴影贴图，贴图内容会与灯位错位。 */
    deps.sunLight.intensity = f.sunIntensity;
    deps.sunLight.color.copy(f.sunColor);
    deps.moonLight.position.copy(f.sunDir).multiplyScalar(-220);
    deps.moonLight.intensity = f.moonIntensity;

    deps.hemi.intensity = f.hemiIntensity;
    deps.hemi.color.copy(f.hemiColor);

    deps.fog.color.copy(f.fogColor);
    deps.fog.density = f.fogDensity;

    // 灯笼夜间点亮（两色由场景主题给；缺省古韵两色）
    deps.lantern.color
      .copy(deps.lanternBase ?? lanternBase)
      .lerp(deps.lanternLit ?? lanternLit, f.lanternOn);
    deps.lanternGlow.opacity = 0.05 + f.lanternOn * 0.2;
    /* 灯脚下的地面光池 + 灯柱自发光：强度跟灯笼同步（白天全灭），整城一次 draw call */
    deps.lamps.setNight(f.lanternOn);

    /* 门楼檐灯的照明：一盏点光跟到最近的门楼外侧，50m 内才点（超出即熄灭） */
    const spot = pickGateLamp(deps.gateAnchors, deps.playerPos);
    if (spot) {
      deps.gateLight.position.set(spot.x, GATE_LAMP_HEIGHT, spot.z);
      deps.gateLight.intensity = f.lanternOn * GATE_LAMP_LUX * spot.falloff;
    } else {
      deps.gateLight.intensity = 0;
    }

    deps.water.setHorizon(f.horizon);
    deps.sky.mesh.position.copy(deps.camera.position);

    /* ---------------------------------------------------------------- 渲染增强同步
     * 后处理昼夜风味 + IBL 节流重烘。IBL 接管漫射后 hemi 只补死角（climate 已压到 0.06~0.2）。 */
    deps.postfx.setBloom(f.bloom);
    deps.postfx.setVignette(f.vignette);
    gradeShadowTint.copy(f.shadowTint);
    if (deps.highTint) gradeHighTint.copy(deps.highTint);
    deps.postfx.setTint(gradeShadowTint, gradeHighTint, f.tintBlend);

    /* ---------------------------------------------------- envState（批3 合并）
     * 可见天空与 PMREM env 共用一份快照：白天太阳方向烘日景，夜里换月亮方向——
     * env-sky 的 moonK 判据 uSunIntensity<1 会自动带月盘月海与星空，环境光与
     * 主天空永远同源。sky 每帧 update（uniform 拷贝，开销可忽略）。 */
    envState.top.copy(f.top);
    envState.horizon.copy(f.horizon);
    envState.ground.copy(f.horizon).multiplyScalar(0.3);
    envState.sunDir.copy(f.envSunDir);
    envState.sunColor.copy(f.envSunColor);
    envState.sunIntensity = f.envSunIntensity;
    envState.stars = f.envStars;
    envState.haze = f.haze;
    envState.cloud = f.cloud;
    envState.cloudLight = f.cloudLight.getHex();
    envState.cloudShade = f.cloudShade.getHex();
    deps.sky.update(envState);
    deps.sky.tick(deps.now());

    /* 水面碎金/月路与天空同源：夜里 uSunIntensity 0.15 + 月色，碎金自动变月路 */
    deps.water.setSun(envState.sunDir, envState.sunColor, envState.sunIntensity);

    const now = deps.now();
    if (deps.env && now - lastEnvAt > deps.envIntervalSec()) {
      lastEnvAt = now;
      deps.scene.environment = deps.env.update(envState);
      deps.scene.environmentIntensity = f.environmentIntensity;
    }
  };

  /* 雨雪权重按 WEATHER_MIX_RATE 渐变，粒子跟着相机生成：殿内会直接下在屋里，
     所以进殿后由调用方停更。 */
  const updateWeather = (dt: number): number => {
    stepWeatherMix(deps.input.weatherMix, deps.input.weather, dt);
    const wet = deps.input.weatherMix[1];
    deps.weatherFx.update(dt, wet, deps.input.weatherMix[2], deps.camera, deps.now());
    return wet;
  };

  return { updateSky, updateWeather };
}

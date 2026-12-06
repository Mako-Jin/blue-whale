/**
 * 城池气候：昼夜 · 天象 · 季候（自 city.ts 抽出，纳入类型检查）。
 *
 * <p>场景文件里这一摊是「算一半、写一半」：日角、天光色、雾浓度、星空强度、
 * 云量、灯笼亮度全在同一段里算完就写进材质与灯光，既没法单测，也看不出
 * 哪一项属于「天空快照」、哪一项是「往 three 对象上赋值」。这里只留前半段：
 * {@link computeSky} 纯计算出一帧的 {@link SkyFrame}（颜色/强度/浓度），
 * 场景文件负责 {@code copy} 到 sunLight / fog / envState / postfx。
 *
 * <p>拆分红线：快照对象预分配、逐帧覆写，{@link computeSky} 内部不再 `new`——
 * 这段在每帧主循环里，分配会直接变成 GC 抖动。
 */
import * as THREE from 'three';
import { smooth } from './terrain';

/** 天象档位（与 {@code world.weather} 取值一致）。 */
export const WEATHER_CLEAR = 0;
export const WEATHER_RAIN = 1;
export const WEATHER_SNOW = 2;
export const WEATHER_HAZE = 3;

/** 天象权重收敛速度（1/s）：约 1.4s 走完 95%，切换不过分突兀。 */
export const WEATHER_MIX_RATE = 2.2;

/* 天空六色：日间天顶/地平线、夜间天顶/地平线、黄昏叠加色。
   数值是 sRGB hex，与原先场景文件里的 Color 构造完全一致。 */
export const SKY_DAY_TOP = 0x2c6cb0;
export const SKY_DAY_BOT = 0xc4e2f7;
export const SKY_NIGHT_TOP = 0x030612;
export const SKY_NIGHT_BOT = 0x0a1730;
export const SKY_DUSK_TOP = 0x2b2350;
export const SKY_DUSK_BOT = 0xf08a3c;

/** 夜间送进 PMREM env 的受光色（月盘/月路同源）。 */
export const ENV_MOON_COLOR = 0x9fb2ff;

/** 季候地面染色：春新绿 / 夏原色 / 秋枯黄 / 冬霜青。 */
export const SEASON_GROUND_TINT: readonly number[] = [0xc8e8a8, 0xffffff, 0xe8c98a, 0xc8d8e8];

/** 灯笼材质：白天暗红褐，夜里点亮成暖橙（按 lanternOn 插值）。 */
export const LANTERN_BASE_COLOR = 0x4a3226;
export const LANTERN_LIT_COLOR = 0xff5a3c;

/* 下面这些 Color 是只读的调色盘底稿：所有插值都先 copy 到目标再 lerp，
   本身永不被修改，因此可以安全地做模块级单例。 */
const DAY_TOP = new THREE.Color(SKY_DAY_TOP);
const DAY_BOT = new THREE.Color(SKY_DAY_BOT);
const NIGHT_TOP = new THREE.Color(SKY_NIGHT_TOP);
const NIGHT_BOT = new THREE.Color(SKY_NIGHT_BOT);
const DUSK_TOP = new THREE.Color(SKY_DUSK_TOP);
const DUSK_BOT = new THREE.Color(SKY_DUSK_BOT);
const SUN_LOW = new THREE.Color(0xffe0b0);
const SUN_NOON = new THREE.Color(0xfff6e0);
const SUN_DUSK = new THREE.Color(0xff8a3c);
const HEMI_NIGHT = new THREE.Color(0x2a3f6b);
const HEMI_DAY = new THREE.Color(0xa8ccff);
const FOG_HAZE = new THREE.Color(0x8f9aa0);
const SHADOW_BASE = new THREE.Color(0x1a2440);
const SHADOW_DUSK = new THREE.Color(0x2a1f3e);
const MOON_COLOR = new THREE.Color(ENV_MOON_COLOR);

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

/** 一帧的天空快照（预分配，逐帧覆写）。 */
export interface SkyFrame {
  /** 太阳方向（单位向量；夜里 y &lt; 0） */
  sunDir: THREE.Vector3;
  /** 送入 env 烘焙的受光方向：白天同太阳，夜里换月亮（太阳反向） */
  envSunDir: THREE.Vector3;
  /** 天顶色 */
  top: THREE.Color;
  /** 地平线色（水面反射、雾、env 地平线共用） */
  horizon: THREE.Color;
  /** 平行光（日）颜色与强度 */
  sunColor: THREE.Color;
  sunIntensity: number;
  /** 平行光（月）强度 */
  moonIntensity: number;
  /** 半球光颜色与强度（IBL 接管漫射后只补死角） */
  hemiColor: THREE.Color;
  hemiIntensity: number;
  /** 天空雾带浓度 0..1（天象为雾时最高） */
  haze: number;
  /** 星空强度 0..1（受昼夜与雾霾双重压制） */
  starsOpacity: number;
  /** 场景指数雾：颜色已按雾霾偏灰，浓度叠加雨雪 */
  fogColor: THREE.Color;
  fogDensity: number;
  /** 昼间系数 0..1（日角高度的平滑阶跃） */
  dayF: number;
  /** 黄昏系数 0..1（|日角高度| 贴近地平线时最高） */
  duskF: number;
  /** 灯笼/窗口点亮的程度（= 1 - dayF） */
  lanternOn: number;
  /** 后处理：泛光与暗角（夜间加强） */
  bloom: number;
  vignette: number;
  /** 后处理：阴影染色与染色混合比例（黄昏偏紫） */
  shadowTint: THREE.Color;
  tintBlend: number;
  /** env 快照：受光色、强度、星空、云量、云的受光/背光色 */
  envSunColor: THREE.Color;
  envSunIntensity: number;
  envStars: number;
  cloud: number;
  cloudLight: THREE.Color;
  cloudShade: THREE.Color;
  /** 环境光（IBL）整体强度：白天略高，夜里压低 */
  environmentIntensity: number;
}

/** 建一份可复用的天空快照（整场只建一次）。 */
export function createSkyFrame(): SkyFrame {
  return {
    sunDir: new THREE.Vector3(0, 1, 0),
    envSunDir: new THREE.Vector3(0, 1, 0),
    top: new THREE.Color(),
    horizon: new THREE.Color(),
    sunColor: new THREE.Color(),
    sunIntensity: 1,
    moonIntensity: 0,
    hemiColor: new THREE.Color(),
    hemiIntensity: 0,
    haze: 0,
    starsOpacity: 0,
    fogColor: new THREE.Color(),
    fogDensity: 0,
    dayF: 1,
    duskF: 0,
    lanternOn: 0,
    bloom: 0.22,
    vignette: 0.32,
    shadowTint: new THREE.Color(),
    tintBlend: 0.22,
    envSunColor: new THREE.Color(),
    envSunIntensity: 1,
    envStars: 0,
    cloud: 0,
    cloudLight: new THREE.Color(),
    cloudShade: new THREE.Color(),
    environmentIntensity: 0.85,
  };
}

/** 计算所需的时相输入（直接传 {@code world} 即可）。 */
export interface SkyInput {
  /** 0..1 一天（0 = 子夜，0.5 = 正午） */
  time: number;
  /** 四档天象权重，下标见 {@code WEATHER_*} */
  weatherMix: ArrayLike<number>;
}

/**
 * 算一帧天空快照。
 *
 * <p>太阳沿东→西弧线：{@code x = cos(角)·0.85}、{@code y = sin(角)}、
 * {@code z = 0.42·cos(角/2)}——横向压到 0.85、纵向不压，是为了让城内的
 * 影子在正午更短、清晨更长，同时东升西落的方位不被拉斜。</p>
 */
export function computeSky(frame: SkyFrame, input: SkyInput): SkyFrame {
  const mix = input.weatherMix;
  const ang = input.time * Math.PI * 2 - Math.PI / 2;
  frame.sunDir.set(Math.cos(ang) * 0.85, Math.sin(ang), 0.42 * Math.cos(ang * 0.5)).normalize();

  const h = frame.sunDir.y;
  const dayF = smooth(h, -0.06, 0.34);
  const duskF = 1 - smooth(Math.abs(h), 0.02, 0.42);
  frame.dayF = dayF;
  frame.duskF = duskF;

  frame.top
    .copy(NIGHT_TOP)
    .lerp(DAY_TOP, dayF)
    .lerp(DUSK_TOP, duskF * 0.75);
  frame.horizon
    .copy(NIGHT_BOT)
    .lerp(DAY_BOT, dayF)
    .lerp(DUSK_BOT, duskF * 0.8);

  const haze = mix[WEATHER_HAZE];
  frame.haze = haze;

  frame.sunIntensity = lerp(0.05, 2.5, dayF);
  frame.sunColor
    .copy(SUN_LOW)
    .lerp(SUN_NOON, smooth(h, 0, 0.4))
    .lerp(SUN_DUSK, duskF * 0.7);

  /* 夜间底光：原先 hemi 0.06 + 月 0.55 + env 0.55，实机画面平均亮度只有 4/255，
     除了灯笼自己亮以外什么都看不见。抬到 0.11 / 0.78 / 0.64 后仍有明确的夜色
     （天顶/地平线色不变），但屋瓦、路面、树冠能读出轮廓——灯再多也照不亮的
     那些地方靠这三档兜住。 */
  frame.moonIntensity = lerp(0.78, 0, dayF);
  frame.hemiIntensity = lerp(0.11, 0.2, dayF);
  frame.hemiColor.copy(HEMI_NIGHT).lerp(HEMI_DAY, dayF);
  frame.starsOpacity = clamp(1 - dayF * 1.5, 0, 0.95) * (1 - haze * 0.9);

  frame.fogColor.copy(frame.horizon).lerp(FOG_HAZE, haze * 0.6);
  frame.fogDensity =
    lerp(0.0016, 0.0052, haze) + mix[WEATHER_RAIN] * 0.0016 + mix[WEATHER_SNOW] * 0.0012;

  frame.lanternOn = 1 - dayF;
  frame.bloom = lerp(0.22, 0.7, frame.lanternOn);
  frame.vignette = lerp(0.32, 0.44, frame.lanternOn);
  frame.shadowTint.copy(SHADOW_BASE).lerp(SHADOW_DUSK, duskF * 0.6);
  frame.tintBlend = lerp(0.22, 0.3, duskF);

  /* env 与可见天空同源：白天太阳方向烘日景，夜里换月亮方向——
     env-sky 的 moonK 判据 uSunIntensity<1 会自动带月盘月海与星空。 */
  frame.envSunDir.copy(frame.sunDir);
  if (h < -0.02) {
    frame.envSunDir.multiplyScalar(-1);
    frame.envSunColor.copy(MOON_COLOR);
    frame.envSunIntensity = 0.15;
    frame.envStars = frame.starsOpacity;
  } else {
    frame.envSunColor.copy(frame.sunColor);
    frame.envSunIntensity = 1;
    frame.envStars = 0;
  }

  /* 云量：晴天给一点底云，雨/雪按权重加厚；受光色随昼夜与太阳色走。 */
  frame.cloud = clamp(0.22 + mix[WEATHER_RAIN] * 0.7 + mix[WEATHER_SNOW] * 0.55, 0, 0.95);
  frame.cloudLight
    .setHex(0xffffff)
    .lerp(frame.sunColor, 0.35)
    .multiplyScalar(0.2 + dayF * 0.8);
  frame.cloudShade.setHex(0x9aa4b0).multiplyScalar(0.15 + dayF * 0.85);
  frame.environmentIntensity = lerp(0.64, 0.85, dayF);
  return frame;
}

/**
 * 天象权重向目标档位指数收敛（雨/雪/雾的强度都从这里出）。
 *
 * <p>直接跳到目标档会让雨点一帧内铺满、下一帧全没；指数收敛让切换有过渡，
 * 且与帧率无关（{@code 1 - e^(-dt·rate)} 按真实时长算，不是按帧数）。</p>
 */
export function stepWeatherMix(mix: number[], weather: number, dt: number): void {
  const k = 1 - Math.exp(-dt * WEATHER_MIX_RATE);
  for (let i = 0; i < 4; i++) {
    mix[i] = lerp(mix[i], i === weather ? 1 : 0, k);
  }
}

/**
 * 树冠逐株色差：以季候基色为底，按实例序号做确定性微扰（同一株每次进圈同色）。
 *
 * <p>整片树冠同色会读成一块塑料；抖动幅度按 HSL 各轴给足但不夸张——
 * 色相 ±0.03、饱和 ±0.045、明度 ±0.05。</p>
 */
export function crownColor(base: THREE.Color, index: number, out: THREE.Color): THREE.Color {
  return out
    .copy(base)
    .offsetHSL(
      Math.sin(index * 12.9898) * 0.5 * 0.06,
      Math.sin(index * 7.233) * 0.5 * 0.09,
      Math.sin(index * 3.117) * 0.5 * 0.1,
    );
}

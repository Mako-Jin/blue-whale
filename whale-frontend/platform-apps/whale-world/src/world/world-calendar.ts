/**
 * 城池历法：现实日期 → 季候 / 天象（纯函数，可单测）。
 *
 * <p>「与现实同步」在时辰那里是照抄墙钟；季候不能照抄——一年只有四季，
 * 所以按**节气近似分界**（立春/立夏/立秋/立冬）把日期映射到 0..3。
 * 分界用固定的「月·日」而不是逐年天文算法：误差一两天，但每年一致、
 * 无依赖、可断言；真要精确到时辰的节气表，那是另一个模块。</p>
 *
 * <p>天象（晴/雨/雪/雾）没有可离线获取的真值。默认走**季节权重 + 确定性哈希**：
 * 同一个日期+时段永远得到同一种天象（不像 Math.random 每次进游戏都不一样），
 * 而不同日期/时段会换——看起来像天气在变，实际上完全可复现，截图与回归都稳。
 * 要接真实天气见 {@code weather-live.ts}（需联网，默认关闭）。</p>
 */

/** 季候下标：与 {@code world.season} 一致。 */
export const SEASON_SPRING = 0;
export const SEASON_SUMMER = 1;
export const SEASON_AUTUMN = 2;
export const SEASON_WINTER = 3;

/** 天象下标：与 {@code climate.ts} 的 {@code WEATHER_*} 一致，此处只做权重表的列序。 */
export const SKY_CLEAR = 0;
export const SKY_RAIN = 1;
export const SKY_SNOW = 2;
export const SKY_HAZE = 3;

/* 节气近似分界（月, 日）：立春 2/4、立夏 5/5、立秋 8/7、立冬 11/7。
   写成 MMDD 整数便于比较——冬季跨年，判据是「>= 1107 或 < 204」。 */
const LICHUN = 204;
const LIXIA = 505;
const LIQIU = 807;
const LIDONG = 1107;

/**
 * 现实日期属于哪一季。
 *
 * <p>例：12 月 6 日 → 冬（自立冬 11/7 起）；2 月 3 日仍算冬，2 月 4 日立春转春。</p>
 */
export function seasonOf(wall: Date): number {
  const md = (wall.getMonth() + 1) * 100 + wall.getDate();
  if (md >= LIDONG || md < LICHUN) {
    return SEASON_WINTER;
  }
  if (md < LIXIA) {
    return SEASON_SPRING;
  }
  if (md < LIQIU) {
    return SEASON_SUMMER;
  }
  return SEASON_AUTUMN;
}

/** 天象换班的时段长度（小时）：每 3 小时重抽一次，一天里也会变几次。 */
export const WEATHER_SLOT_HOURS = 3;

/**
 * 各季的天象权重，列序 = 晴 / 雨 / 雪 / 雾。
 *
 * <p>夏天雪权重为 0（抽不到），冬天雪接近一半；江南的秋多雾霾、春多绵雨，
 * 所以秋雾权重最高。数值只求「看起来合理」，无史料依据。</p>
 */
export const SEASON_WEATHER_WEIGHTS: readonly (readonly number[])[] = [
  [0.46, 0.34, 0.06, 0.14], // 春：新绿多雨
  [0.36, 0.46, 0.0, 0.18], // 夏：梅雨/雷雨
  [0.46, 0.2, 0.06, 0.28], // 秋：秋高气爽 + 雾霾
  [0.34, 0.05, 0.47, 0.14], // 冬：雪
];

/**
 * 确定性伪随机：同样的 (日, 时段, 季) 永远得到同一个 0..1。
 *
 * <p>用 Math.imul 做 32 位混洗——普通乘法在 JS 里超过 2^53 会丢精度，
 * 低位不再随机，同一片城市的天气会周期性「复读」。</p>
 */
export function hashUnit(a: number, b: number, c: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b);
  h ^= Math.imul(b + 0x165667b1, 0xc2b2ae35);
  h ^= Math.imul(c + 0x27d4eb2f, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2545f491);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** 本地日期序数（天）。用本地日历分量而非时间戳，避免时区把「今天」切错。 */
function dayIndex(wall: Date): number {
  return Math.floor(Date.UTC(wall.getFullYear(), wall.getMonth(), wall.getDate()) / 86_400_000);
}

/**
 * 当前天象时段序号（全局单调递增）。
 *
 * <p>只用来判断「该换班了」——值本身没有意义，但换了它就必须重抽一次天象。</p>
 */
export function weatherSlotOf(wall: Date): number {
  const slotsPerDay = 24 / WEATHER_SLOT_HOURS;
  return dayIndex(wall) * slotsPerDay + Math.floor(wall.getHours() / WEATHER_SLOT_HOURS);
}

/**
 * 按日期与季候抽当前天象。
 *
 * @param wall 现实时间
 * @param season 0..3（手动钉住季候时传钉住的那一季——「强设冬天」就该能下雪）
 */
export function weatherOf(wall: Date, season: number): number {
  const weights = SEASON_WEATHER_WEIGHTS[season] ?? SEASON_WEATHER_WEIGHTS[SEASON_AUTUMN];
  const slot = weatherSlotOf(wall);
  const r = hashUnit(dayIndex(wall), slot, season);
  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i];
    if (r < acc) {
      return i;
    }
  }
  return SKY_CLEAR;
}

/* 调试参数的可读别名：`?season=冬` 与 `?season=winter` 都要认。
   数字下标照收——e2e 里写 `?season=2` 比写中文省事。 */
const SEASON_ALIASES: Record<string, number> = {
  春: SEASON_SPRING,
  夏: SEASON_SUMMER,
  秋: SEASON_AUTUMN,
  冬: SEASON_WINTER,
  spring: SEASON_SPRING,
  summer: SEASON_SUMMER,
  autumn: SEASON_AUTUMN,
  fall: SEASON_AUTUMN,
  winter: SEASON_WINTER,
};

const WEATHER_ALIASES: Record<string, number> = {
  晴: SKY_CLEAR,
  雨: SKY_RAIN,
  雪: SKY_SNOW,
  雾: SKY_HAZE,
  clear: SKY_CLEAR,
  sunny: SKY_CLEAR,
  rain: SKY_RAIN,
  rainy: SKY_RAIN,
  snow: SKY_SNOW,
  snowy: SKY_SNOW,
  fog: SKY_HAZE,
  haze: SKY_HAZE,
};

function parseAlias(
  raw: string | null,
  table: Record<string, number>,
  count: number,
): number | null {
  if (raw === null) {
    return null;
  }
  const text = raw.trim();
  if (!text) {
    return null;
  }
  const lower = text.toLowerCase();
  if (table[lower] !== undefined) {
    return table[lower];
  }
  if (table[text] !== undefined) {
    return table[text];
  }
  const index = Number(text);
  return Number.isInteger(index) && index >= 0 && index < count ? index : null;
}

/** 解析 `?season=` 调试参数（0..3 / 春/夏/秋/冬 / spring…）。解析不了返回 null。 */
export function parseSeasonParam(raw: string | null): number | null {
  return parseAlias(raw, SEASON_ALIASES, 4);
}

/** 解析 `?weather=` 调试参数（0..3 / 晴/雨/雪/雾 / clear…）。`live` 不在这里处理。 */
export function parseWeatherParam(raw: string | null): number | null {
  return parseAlias(raw, WEATHER_ALIASES, 4);
}

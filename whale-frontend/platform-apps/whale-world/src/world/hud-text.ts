/**
 * HUD 文案（时辰 / 季候 · 天象 / 同屏人数），自 city.ts 抽出并纳入类型检查。
 *
 * <p>这三行看着简单，坑全在边界：十二时辰跨日、分钟补零、季候与天象的语序
 * 在中英里是否一致。原来它们和 DOM 写值、缓存比较搅在一起，26 条语言词条
 * 只能靠静态扫描守；抽成纯函数后可以直接断言输出的字面形态。</p>
 *
 * <p>文案经 {@code ct}/{@code ctf} 走统一词表，语言切换后的重绘由调用方
 * （缓存比较）自然触发。</p>
 */
import { ct, ctf } from './city-terms';

/** 十二时辰：子时跨日（23:00~01:00），故下标要按 (hh+1)%24 算。 */
export const SHICHEN = [
  '子',
  '丑',
  '寅',
  '卯',
  '辰',
  '巳',
  '午',
  '未',
  '申',
  '酉',
  '戌',
  '亥',
];

/** 季候：春 / 夏 / 秋 / 冬（与 world.season 取值一致）。 */
export const SEASONS = ['春', '夏', '秋', '冬'];

/** 天象：晴 / 雨 / 雪 / 雾（与 world.weather 取值一致）。 */
export const WEATHER = ['晴', '雨', '雪', '雾'];

const pad2 = (n: number): string => String(n).padStart(2, '0');

/**
 * 时辰文字：`午时 · 12:00`。
 *
 * @param time 0..1 的一天（0 = 子夜，0.5 = 正午）
 */
export function hudClockText(time: number): string {
  const totalH = time * 24;
  const hh = Math.floor(totalH);
  const mm = Math.floor((totalH - hh) * 60);
  const chen = SHICHEN[Math.floor(((hh + 1) % 24) / 2)];
  return ctf('{chen}时 · {time}', { chen: ct(chen), time: `${pad2(hh)}:${pad2(mm)}` });
}

/**
 * 季候 · 天象：`秋 · 雨`。
 *
 * <p>两者都是单词，语序在两种语言里一致；靠 ct 换值即可，不必再套模板。</p>
 */
export function hudDateText(season: number, weather: number): string {
  return `${ct(SEASONS[season])} · ${ct(WEATHER[weather])}`;
}

/**
 * 同屏人数：`同屏 3 人 · NPC 6 · 联机`。
 *
 * @param peerCount 含自己的同屏人数
 * @param npcCount 城内 NPC 数
 * @param mode 联机通道模式（local = 本地模拟）
 */
export function hudOnlineText(
  peerCount: number,
  npcCount: number,
  mode: 'local' | 'ws',
): string {
  const net = ct(mode === 'local' ? '单机模拟' : '联机');
  return ctf('同屏 {count} 人 · NPC {npc} · {net}', {
    count: peerCount,
    npc: npcCount,
    net,
  });
}

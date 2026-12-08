/**
 * 内景「一殿一份配置」的契约层（P5.1 第一片）。
 *
 * <p>P5.1 的验收是「新增一殿只加配置，不改渲染器」。前几轮已经把**主题**（陈设、背景、
 * 地毯/灯/环境光色）做成了表，但"像不像它自己"还有一半留在渲染器里：门外庭院四色、
 * 格扇透光色是 `interior.ts` 里的一张常量表和一句三元表达式。结果是——要改皇城的院墙颜色，
 * 得翻进一千行的几何文件；想知道"外城的厅长什么样"，也没法在不跑渲染的情况下回答。</p>
 *
 * <p>这一层把这两件事收进同一张**分区样式表**，并给出校验函数，让"配置写错"在
 * 单测里就红，而不是进殿以后看着一块黑地毯发愣：</p>
 *
 * <ul>
 *   <li>`theme.key` 必须等于它在表里的键：HUD、调试探针、`hasInteriorTheme` 都按 key 找，
 *       写错不会报错，只会"这殿的陈设忽然变成庶务厅"；</li>
 *   <li>颜色必须是 `0x000000`–`0xffffff` 的整数：`setHex(NaN)` 在 three 里不抛，只是变黑；</li>
 *   <li>陈设至少一件且不重复：重复等于白占一个记忆点。</li>
 * </ul>
 *
 * <p>纯数据 + 纯函数，不 import three.js、不碰 DOM。</p>
 */

import type { InteriorBackdrop, InteriorTheme, InteriorZone } from './interior-themes';
import { INTERIOR_PROP_KINDS } from './interior-themes';

/** 门外庭院配色：铺地 / 院墙 / 瓦面 / 廊柱与门板 */
export interface CourtPalette {
  stone: number;
  wall: number;
  roof: number;
  wood: number;
}

/** 一个分区的默认长相 */
export interface ZoneStyle {
  /**
   * 门外庭院四色。
   *
   * <p>皇城红墙黄瓦、内城灰墙灰瓦、外城木构店招——不用写"区"字，玩家站在门内
   * 看出去就该认得出自己在哪一环。</p>
   */
  court: CourtPalette;
  /** 格扇透光色：日光照进来时窗棂被染上的颜色 */
  lattice: number;
}

/**
 * 分区样式表。
 *
 * <p>**改这里就等于改全城**：同一个分区的三十座殿共用一套庭院与窗色，这是刻意的——
 * 分区是"你在城的哪一环"的空间语言，不该逐殿漂移。</p>
 */
export const ZONE_STYLES: Record<InteriorZone, ZoneStyle> = {
  royal: {
    court: { stone: 0xb9b09b, wall: 0x8f3a2c, roof: 0x9c7426, wood: 0x76291f },
    lattice: 0xffefcf,
  },
  district: {
    court: { stone: 0x9a9384, wall: 0x8f8a7e, roof: 0x3a3b40, wood: 0x5d3a25 },
    lattice: 0xe9f0e2,
  },
  outer: {
    court: { stone: 0x7f786a, wall: 0x4a3524, roof: 0x8a5a2e, wood: 0x3f2a1c },
    lattice: 0xd8e6ff,
  },
};

/** 取分区的默认长相（未知分区退到内城，与主题表的兜底一致） */
export function zoneStyle(zone: InteriorZone): ZoneStyle {
  return ZONE_STYLES[zone] ?? ZONE_STYLES.district;
}

/**
 * 一殿进殿后要落到材质上的**全部颜色**。
 *
 * <p>渲染器只需要这一份：地毯来自殿色混合，灯与环境光来自主题，庭院与格扇来自分区。</p>
 */
export interface InteriorLook {
  court: CourtPalette;
  lattice: number;
  carpet: number;
  lamp: number;
  ambient: number;
}

/** 由主题解析出这一殿的完整配色 */
export function interiorLook(theme: InteriorTheme): InteriorLook {
  const style = zoneStyle(theme.zone);
  return {
    court: style.court,
    lattice: style.lattice,
    carpet: theme.carpet,
    lamp: theme.lamp,
    ambient: theme.ambient,
  };
}

/** 合法的门外背景（与 `InteriorBackdrop` 同源，运行期也要能查） */
export const INTERIOR_BACKDROPS: readonly InteriorBackdrop[] = [
  'royal-court',
  'royal-axis',
  'royal-garden',
  'district-yard',
  'district-lane',
  'outer-street',
  'outer-stage',
  'outer-observatory',
];

/** 0x000000–0xffffff 的整数（NaN / 负数 / 小数 / 越界都算非法） */
export function isHexColor(value: number): boolean {
  return Number.isInteger(value) && value >= 0x000000 && value <= 0xffffff;
}

const PROP_KINDS = new Set<string>(INTERIOR_PROP_KINDS);
const BACKDROPS = new Set<string>(INTERIOR_BACKDROPS);

/**
 * 校验一条主题记录。
 *
 * @param tableKey 它在 `INTERIOR_THEMES` 里的键（必须与 `theme.key` 一致）
 * @returns 问题清单；空数组表示通过
 */
export function validateInteriorTheme(tableKey: string, theme: InteriorTheme): string[] {
  const issues: string[] = [];

  if (theme.key !== tableKey) {
    issues.push(`${tableKey}: theme.key 是「${theme.key}」，与表键不一致（按 key 查找会落到兜底）`);
  }
  if (theme.hint.trim().length === 0) {
    issues.push(`${tableKey}: hint 为空（HUD 与调试口都要用一句话说明这殿记得住什么）`);
  }
  if (theme.props.length === 0) {
    issues.push(`${tableKey}: props 为空（进殿会是一间没有任何记忆点的空房）`);
  }
  const seen = new Set<string>();
  for (const prop of theme.props) {
    if (!PROP_KINDS.has(prop)) {
      issues.push(`${tableKey}: 未登记的陈设 id「${prop}」（几何实现见 interior-props.ts）`);
    }
    if (seen.has(prop)) {
      issues.push(`${tableKey}: 陈设「${prop}」重复登记（白占一个记忆点）`);
    }
    seen.add(prop);
  }
  if (!BACKDROPS.has(theme.backdrop)) {
    issues.push(`${tableKey}: 未登记的门外背景「${theme.backdrop}」`);
  }
  if (theme.brightness !== undefined) {
    const b = theme.brightness;
    if (!Number.isFinite(b) || b < BRIGHTNESS_RANGE.min || b > BRIGHTNESS_RANGE.max) {
      issues.push(
        `${tableKey}: brightness=${String(b)} 超出 ${BRIGHTNESS_RANGE.min}–${BRIGHTNESS_RANGE.max}`,
      );
    }
  }
  for (const field of ['carpet', 'lamp', 'ambient'] as const) {
    if (!isHexColor(theme[field])) {
      issues.push(`${tableKey}: ${field}=${String(theme[field])} 不是合法颜色（应为 0x000000–0xffffff 的整数）`);
    }
  }
  return issues;
}

/** 校验整张主题表，把所有问题拼成一条扁平清单（CI 里一次性看完） */
export function validateInteriorTable(table: Record<string, InteriorTheme>): string[] {
  const issues: string[] = [];
  for (const [key, theme] of Object.entries(table)) {
    issues.push(...validateInteriorTheme(key, theme));
  }
  return issues;
}

/* ------------------------------------------------------------------ 灯 */

/**
 * 灯架：两档（拨亮 / 拨暗）各三个亮度 + 灯罩自发光。
 *
 * <p>数值是 P4.6「可互动家具」定下来的：灯架点光 92、屏风洗墙 72、环境光 0.85；
 * 拨暗时点光与洗墙归零、环境光降到 0.3——不是全黑，暗下来仍要看得见路。</p>
 */
export interface LightRig {
  on: { lamp: number; wash: number; ambient: number; shade: number };
  off: { lamp: number; wash: number; ambient: number; shade: number };
}

/**
 * 默认灯架 = 所有殿共用的那套亮度。
 *
 * <p>「这殿该更暗」不该靠改几何或加灯，而该改主题里的 `brightness`：这里把它乘上去，
 * 得到这一殿真正要用的两档。</p>
 */
export const DEFAULT_LIGHT_RIG: LightRig = {
  on: { lamp: 92, wash: 72, ambient: 0.85, shade: 1.5 },
  off: { lamp: 0, wash: 0, ambient: 0.3, shade: 0.08 },
};

/** 亮度系数的合法区间：低于 0.4 会看不见家具，高于 2 会把墙照爆 */
export const BRIGHTNESS_RANGE = { min: 0.4, max: 2 } as const;

/** 把主题里的亮度系数夹进合法区间；缺省 / 非法一律按 1（= 与今天完全一致） */
export function resolveBrightness(theme: InteriorTheme): number {
  const raw = theme.brightness;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 1;
  return Math.min(BRIGHTNESS_RANGE.max, Math.max(BRIGHTNESS_RANGE.min, raw));
}

/**
 * 这一殿真正要用的灯架。
 *
 * <p>只缩放**拨亮**那一档：拨暗是"我暂时不要光"，不该因为某殿更亮就跟着变亮。
 * 灯罩自发光同乘，否则灯罩会亮着但照不亮东西，看着像贴纸。</p>
 */
export function interiorLightRig(theme: InteriorTheme): LightRig {
  const k = resolveBrightness(theme);
  if (k === 1) return DEFAULT_LIGHT_RIG;
  return {
    on: {
      lamp: DEFAULT_LIGHT_RIG.on.lamp * k,
      wash: DEFAULT_LIGHT_RIG.on.wash * k,
      ambient: DEFAULT_LIGHT_RIG.on.ambient * k,
      shade: DEFAULT_LIGHT_RIG.on.shade * k,
    },
    off: DEFAULT_LIGHT_RIG.off,
  };
}

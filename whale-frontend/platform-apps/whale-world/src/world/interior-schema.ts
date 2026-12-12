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
      issues.push(
        `${tableKey}: ${field}=${String(theme[field])} 不是合法颜色（应为 0x000000–0xffffff 的整数）`,
      );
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

/* ------------------------------------------------------------------ 壳 */

/**
 * 壳的几何参数（米，局部坐标原点在地面中心）。
 *
 * <p>「一殿一份配置」的最后一块：颜色早就是数据了，但**尺寸**还散在 `interior.ts`
 * 一千行的几何里——门洞多宽、耳房多深、灯架摆哪，只有跑起来才知道。收进这里有两个
 * 直接好处：单测能在不建 three 场景的前提下读它们；P5.4「按需构建」也能先按这份
 * 参数算预算（顶点数、碰撞盒数量），不必等几何建出来。</p>
 *
 * <p>**改这里等于改整间厅**：三十座殿共用一间壳，尺寸漂移会让殿内小地图、
 * 碰撞盒与第三人称相机同时错位——所以 {@link validateInteriorShell} 会把这些
 * 互相牵制的量（门洞不得宽过墙、屏风不得穿出后墙、灯架不得立在墙上）逐条钉住。</p>
 */
export interface InteriorShellConfig {
  /** 主厅净尺寸：面阔 / 进深 / 檐高 */
  size: { w: number; d: number; h: number };
  /** 墙厚（米） */
  wallT: number;
  /** 南墙门洞：宽 / 高 / 门扇全开内摆角（弧度） */
  door: { w: number; h: number; swing: number };
  /** 主屏风落位（局部坐标） */
  screen: { x: number; y: number; z: number };
  /** 公案中心 z */
  deskZ: number;
  /**
   * 东耳房：与主厅东墙共面（x0 = size.w / 2），进深沿 z 居中。
   *
   * <p>高度必须等于主厅：第三人称相机在主厅按 7 米净高调过，压矮会穿顶，
   * `validateInteriorShell` 会拒绝不等高的配置。</p>
   */
  eastRoom: { w: number; d: number; h: number; doorW: number; doorH: number };
  /** 耳房小案离耳房北墙（z0）的距离 */
  sideDeskInset: number;
  /** 落地灯架（局部坐标）：至少两座，`lamps[1]` 是可按 E 拨灯的那座 */
  lamps: ReadonlyArray<readonly [number, number]>;
  /** 三足香炉（局部坐标）；必须与灯架错开，否则两个交互点重合 */
  incense: readonly [number, number];
}

/** 当前这间厅：18×14×7 米，东耳房 8×6.5 米 */
export const INTERIOR_SHELL: InteriorShellConfig = {
  size: { w: 18, d: 14, h: 7 },
  wallT: 0.4,
  door: { w: 3.6, h: 4.2, swing: 1.35 },
  screen: { x: 0, y: 1.9, z: -5.2 },
  deskZ: -4,
  eastRoom: { w: 8, d: 6.5, h: 7, doorW: 2.4, doorH: 3 },
  sideDeskInset: 0.9,
  lamps: [
    [-5.6, -1.2],
    [5.6, -1.2],
  ],
  incense: [-5.6, 1.2],
};

/** 耳房在局部坐标里的矩形（x0 与主厅东墙共面） */
export interface EastRoomRect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  w: number;
  d: number;
  h: number;
  doorW: number;
  doorH: number;
}

/**
 * 由壳配置算出耳房矩形。
 *
 * <p>几何、碰撞盒、殿内小地图都读这一份：三处各写一套坐标，就是「看着有墙却走得过去」
 * 这类 bug 的来源。</p>
 */
export function eastRoomRect(cfg: InteriorShellConfig): EastRoomRect {
  const { size, eastRoom } = cfg;
  const x0 = size.w / 2;
  return {
    x0,
    x1: x0 + eastRoom.w,
    z0: -eastRoom.d / 2,
    z1: eastRoom.d / 2,
    w: eastRoom.w,
    d: eastRoom.d,
    h: eastRoom.h,
    doorW: eastRoom.doorW,
    doorH: eastRoom.doorH,
  };
}

/** 交互点与灯架之间至少留出的距离：重合会让「按 E 到底拨灯还是添香」变成掷硬币 */
const MIN_FIXTURE_GAP = 1;

/**
 * 耳房小案的落位（局部坐标）。
 *
 * <p>几何、碰撞盒、`deskSpot()` 三处都要它：各算一遍就会有一处算错。</p>
 */
export function sideDeskRect(cfg: InteriorShellConfig): { x: number; z: number } {
  const rect = eastRoomRect(cfg);
  return { x: (rect.x0 + rect.x1) / 2, z: rect.z0 + cfg.sideDeskInset };
}

/**
 * 校验壳的几何参数。
 *
 * <p>这类错误不会抛异常：墙薄到 0 只是墙消失，屏风写到后墙外只是屏风嵌进墙里，
 * 灯架立在墙中心线上只是灯从墙里长出来。所以逐条钉死，让它在单测里红。</p>
 *
 * @param cfg 待校验配置
 * @returns 问题清单；空数组表示通过
 */
export function validateInteriorShell(cfg: InteriorShellConfig): string[] {
  const issues: string[] = [];
  const { size, wallT, door, screen, deskZ, eastRoom, sideDeskInset, lamps, incense } = cfg;

  for (const field of ['w', 'd', 'h'] as const) {
    if (!Number.isFinite(size[field]) || size[field] <= 0) {
      issues.push(`size.${field}=${String(size[field])} 必须是正数（米）`);
    }
  }
  const halfW = size.w / 2;
  const halfD = size.d / 2;

  // 墙厚：0 会让墙消失，>= 0.3 才挡得住贴墙的相机；超过 1 米则是城墙不是隔墙
  if (!Number.isFinite(wallT) || wallT < 0.3 || wallT > 1) {
    issues.push(`wallT=${String(wallT)} 应在 0.3–1.0 米（太薄相机贴墙会穿帮）`);
  }
  // 门洞必须真的开在墙上，且门扇摆角不能超过 90°（超过会摆进墙里）
  if (door.w <= 0 || door.w >= size.w) {
    issues.push(`door.w=${String(door.w)} 必须大于 0 且小于面阔 ${size.w}`);
  }
  if (door.h <= 0 || door.h >= size.h) {
    issues.push(`door.h=${String(door.h)} 必须大于 0 且小于檐高 ${size.h}`);
  }
  if (!(door.swing > 0 && door.swing <= Math.PI / 2)) {
    issues.push(`door.swing=${String(door.swing)} 应在 (0, π/2]，否则门扇会摆进墙里`);
  }
  // 屏风与公案：都得在厅内，且屏风在公案之后（z 更小）
  if (Math.abs(screen.x) + 3.4 > halfW) {
    issues.push(`screen.x=${String(screen.x)} 会让 5.6 米宽的屏座穿出侧墙`);
  }
  if (screen.z >= 0 || screen.z < -halfD + 0.5) {
    issues.push(
      `screen.z=${String(screen.z)} 应落在后半场、且离后墙不近于 0.5 米（${-halfD + 0.5} ≤ screen.z < 0）`,
    );
  }
  if (deskZ >= 0 || deskZ < -halfD + 1.5) {
    issues.push(`deskZ=${String(deskZ)} 应在前半场靠后（${-halfD + 1.5} ≤ deskZ < 0）`);
  }
  if (screen.z >= deskZ) {
    issues.push(`screen.z=${String(screen.z)} 必须在公案（z=${deskZ}）之后`);
  }
  // 耳房：与主厅同高，门洞开得进它的进深里
  if (eastRoom.h !== size.h) {
    issues.push(`eastRoom.h=${String(eastRoom.h)} 必须等于主厅檐高 ${size.h}（压矮会穿顶）`);
  }
  if (eastRoom.w <= 0 || eastRoom.d <= 0) {
    issues.push('eastRoom.w / eastRoom.d 必须是正数');
  }
  if (eastRoom.d > size.d) {
    issues.push(`eastRoom.d=${String(eastRoom.d)} 深过主厅进深 ${size.d}（耳房会从南北墙穿出）`);
  }
  if (eastRoom.doorW <= 0 || eastRoom.doorW >= eastRoom.d) {
    issues.push(`eastRoom.doorW=${String(eastRoom.doorW)} 必须大于 0 且小于耳房进深`);
  }
  if (eastRoom.doorH <= 0 || eastRoom.doorH >= eastRoom.h) {
    issues.push(`eastRoom.doorH=${String(eastRoom.doorH)} 必须大于 0 且小于耳房净高`);
  }
  const rect = eastRoomRect(cfg);
  if (sideDeskInset <= 0 || sideDeskInset >= rect.d) {
    issues.push(`sideDeskInset=${String(sideDeskInset)} 应落在耳房进深内（0, ${rect.d}）`);
  }
  // 灯架与香炉：在厅内、不重复、彼此错开
  if (lamps.length < 2) {
    issues.push(`lamps 至少两座（当前 ${lamps.length} 座），lampSpot 取 lamps[1]`);
  }
  const seen = new Set<string>();
  for (const [lx, lz] of lamps) {
    if (Math.abs(lx) > halfW - 0.5 || Math.abs(lz) > halfD - 0.5) {
      issues.push(
        `灯架 (${lx}, ${lz}) 贴着或穿出了墙（厅内可用范围 ±${halfW - 0.5} / ±${halfD - 0.5}）`,
      );
    }
    const tag = `${lx},${lz}`;
    if (seen.has(tag)) {
      issues.push(`灯架 (${tag}) 重复（两盏灯叠在一处会双倍曝光）`);
    }
    seen.add(tag);
  }
  for (const [lx, lz] of lamps) {
    const gap = Math.hypot(lx - incense[0], lz - incense[1]);
    if (gap < MIN_FIXTURE_GAP) {
      issues.push(
        `香炉 (${incense[0]}, ${incense[1]}) 距灯架 (${lx}, ${lz}) 仅 ${gap.toFixed(2)} 米，两个交互点会重叠`,
      );
    }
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

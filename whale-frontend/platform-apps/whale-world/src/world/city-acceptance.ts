/**
 * Phase 6 验收矩阵（P6.1 的自动化部分）。
 *
 * <p>计划里写的是「30 座逐项打勾：可进入、3 记忆点、屏风可用、无穿模、FPS、i18n」。
 * 人工打勾的问题不是打不完，而是**打完之后没人知道它还成不成立**——之后任何一次
 * 增删殿、改屏风绑定、换布局，勾都还留在纸上。这里把那六项拆成数据，能自动判的
 * 自动判，判不了的说清由谁判（穿模交给 `world-indoor-tour` 的逐殿巡检、FPS 交给
 * `world-perf-gate` 的全局门线），不再把 e2e 与真机读数抄进单测里假装覆盖。</p>
 *
 * <p><b>「3 记忆点」不是「3 件陈设」。</b>计划 §3.4 的原话是「每座至少一个主题家具、
 * 一个主题纹样/色彩、一个主题声景或光影」；§3.2 又按 S/A/B/C/D 分级规定了各档的
 * 室内标准（S 级三件陈设、A 级两件、B 级一件、C 级一主一特色、D 级仅地标）。两处
 * 合起来才是验收口径：**陈设数按等级判，记忆点文案按"有独立布局则须三句"判**。
 * 一刀切要求所有殿三件陈设，会把外城九处门厅与两座配殿全判红——那不是质量问题，
 * 是拿错了尺子。</p>
 *
 * <p><b>为什么是 32 行而不是 30 行：</b>「30 座」的口径来自 `SCREEN_HALL`——有业务
 * 屏风的 30 座。典籍阁与玉衡阁是皇城的两座配殿，可进、有主题，只是没有业务屏风
 * （D 级）。只列 30 行会让人误以为城里只有 30 座建筑，所以矩阵按 `city-layout.json`
 * 的 32 座 `BUILDING` 出，无屏风的两座显式标成 D 级豁免，而不是悄悄漏掉。</p>
 */

import cityLayout from './city-layout.json';
import { HALL_ENTRIES, SCREEN_HALL } from './city-hall-entries';
import { CITY_NODE_LABELS } from './city-terms';
import { INTERIOR_THEMES } from './interior-themes';
import type { InteriorLayout } from './interior-layout';

/** 验收分区口径（`city-layout.json` 的父节点 → 计划里的三段） */
export type AcceptanceZone = 'royal' | 'inner' | 'outer';

/** 计划 §3.2 的建筑分级 */
export type AcceptanceGrade = 'S' | 'A' | 'B' | 'C' | 'D';

/** 判不了的项交给谁，直接写进矩阵，别让读者以为单测把穿模也验了 */
export interface AcceptanceDelegated {
  /** 穿模：`world-indoor-tour` 逐殿巡检（落点 y、屏风与 rect 对得上） */
  clipping: 'e2e';
  /** 帧率：`world-perf-gate` 全局门线（静止 fps ≥ 14，集显真机） */
  fps: 'gate';
}

/** 一座建筑的验收行 */
export interface AcceptanceRow {
  nodeKey: string;
  /** 中文名（`city-layout.json`，英文名在 `CITY_NODE_LABELS`） */
  name: string;
  zone: AcceptanceZone;
  grade: AcceptanceGrade;
  /** 可进入：`HALL_ENTRIES` 里有这座殿的门槛（D 级不强制） */
  enterable: boolean;
  /** 记忆点文案条数：有布局取布局的，没有布局取内景主题的 `props` 数 */
  memoryPoints: number;
  memorySource: 'layout' | 'theme';
  /** 主题陈设件数（`INTERIOR_THEMES.props`） */
  props: number;
  /** 业务屏风 id（`SCREEN_HALL` 反查；D 级为 null） */
  screenId: string | null;
  /** 布局里的屏风与 `SCREEN_HALL` 是否指向同一块屏（无布局 = 无从核对，记 true） */
  screenConsistent: boolean;
  /** 独立布局的房间数（0 = 走通用厅壳） */
  layoutRooms: number;
  /** 布局引用是否闭合：入口房间、陈设房间、屏风房间都在 rooms 里 */
  layoutRefsOk: boolean;
  /** 英文殿名 / 副题（`CITY_NODE_LABELS`） */
  i18nName: string;
  i18nSub: string;
  /** 判不了的两项，写明出处 */
  delegated: AcceptanceDelegated;
  /** 缺项（空数组 = 这一座按等级全过） */
  gaps: string[];
}

/** 各等级的最低要求（§3.2 室内标准 + §3.4 三类记忆点） */
export const GRADE_RULES: Record<
  AcceptanceGrade,
  {
    /** 至少几件主题陈设 */
    props: number;
    /** 有独立布局时至少几句记忆点文案；0 = 不做要求 */
    memoryPoints: number;
    /** 是否必须有业务屏风 */
    screen: boolean;
    /** 是否必须可进入 */
    enterable: boolean;
  }
> = {
  // 数枢殿：三层台基、前殿/后殿/耳房，三件主题陈设（浑仪/文牍/史册）
  S: { props: 3, memoryPoints: 3, screen: true, enterable: true },
  // 皇城八中枢：前厅 + 公案 + 后室，两件主题陈设
  A: { props: 2, memoryPoints: 3, screen: true, enterable: true },
  // 内城十二坊：前院 + 正房 + 厢房，一件主题陈设
  B: { props: 1, memoryPoints: 3, screen: true, enterable: true },
  // 外城九处：一主空间 + 一特色空间，没有独立布局文案
  C: { props: 1, memoryPoints: 0, screen: true, enterable: true },
  // 典籍阁 / 玉衡阁：仅地标，可进但不强制，无业务屏风
  D: { props: 1, memoryPoints: 0, screen: false, enterable: false },
};

const ZONE_BY_PARENT: Record<string, AcceptanceZone> = {
  'royal-city': 'royal',
  'inner-city': 'inner',
  'outer-city': 'outer',
};

/** 皇城里不是 A 级的三座（其余八中枢按 A 级） */
const ROYAL_GRADE_OVERRIDES: Record<string, AcceptanceGrade> = {
  'shushu-hall': 'S',
  'dianji-pavilion': 'D',
  'yuheng-pavilion': 'D',
};

/** 没有独立布局时的等级推断：皇城 A（S/D 走覆盖表）、内城 B、外城 C */
function gradeOf(nodeKey: string, zone: AcceptanceZone, layout?: InteriorLayout): AcceptanceGrade {
  if (layout?.grade) {
    return layout.grade as AcceptanceGrade;
  }
  if (zone === 'royal') {
    return ROYAL_GRADE_OVERRIDES[nodeKey] ?? 'A';
  }
  return zone === 'inner' ? 'B' : 'C';
}

type CityNode = {
  nodeKey: string;
  nodeType: string;
  name: string;
  parentKey: string | null;
};

/** 屏风 id → 殿 nodeKey 的反查表（`SCREEN_HALL` 是殿 → 屏，矩阵要反过来问） */
function screenIdByHall(): Map<string, string> {
  const map = new Map<string, string>();
  for (const [screenId, nodeKey] of Object.entries(SCREEN_HALL)) {
    map.set(nodeKey, screenId);
  }
  return map;
}

function refsClosed(layout: InteriorLayout): boolean {
  const rooms = new Set(layout.rooms.map((room) => room.id));
  if (!rooms.has(layout.entrance.roomId)) {
    return false;
  }
  if (layout.props.some((prop) => !rooms.has(prop.roomId))) {
    return false;
  }
  if (layout.screen && !rooms.has(layout.screen.roomId)) {
    return false;
  }
  return true;
}

/**
 * 生成验收矩阵。
 *
 * @param layouts 独立内景布局，按 nodeKey 索引（`import.meta.glob` 的产物）
 * @returns 32 行，顺序同 `city-layout.json` 的 `buildings`
 */
export function buildAcceptanceMatrix(
  layouts: ReadonlyMap<string, InteriorLayout>,
): AcceptanceRow[] {
  const screenOf = screenIdByHall();
  const enterable = new Set(HALL_ENTRIES.map((entry) => entry.nodeKey));

  return (cityLayout as { buildings: CityNode[] }).buildings
    .filter((node) => node.nodeType === 'BUILDING' && node.parentKey !== null)
    .map((node) => {
      const zone = ZONE_BY_PARENT[node.parentKey as string];
      const layout = layouts.get(node.nodeKey);
      const theme = INTERIOR_THEMES[node.nodeKey];
      const screenId = screenOf.get(node.nodeKey) ?? null;
      const label = CITY_NODE_LABELS[node.nodeKey];
      const grade = gradeOf(node.nodeKey, zone, layout);
      const rule = GRADE_RULES[grade];

      const props = theme?.props.length ?? 0;
      const memoryPoints = layout?.memoryPoints.length ?? props;
      const memorySource: 'layout' | 'theme' = layout ? 'layout' : 'theme';

      // 只有"有布局"才谈屏风归属一致：布局里的 screenId 必须就是 SCREEN_HALL 那一块。
      // 无布局的殿无从核对，交给运行时的 SCREEN_HALL（`screenForHall` 只读那张表），
      // 记 true 而不是判红 —— 否则外城九处门厅会因为"没有布局文件"被当成错。
      const screenConsistent = layout
        ? (layout.screen?.screenId ?? null) === screenId
        : true;

      const row: AcceptanceRow = {
        nodeKey: node.nodeKey,
        name: node.name,
        zone,
        grade,
        enterable: enterable.has(node.nodeKey),
        memoryPoints,
        memorySource,
        props,
        screenId,
        screenConsistent,
        layoutRooms: layout?.rooms.length ?? 0,
        layoutRefsOk: layout ? refsClosed(layout) : true,
        i18nName: label?.name ?? '',
        i18nSub: label?.sub ?? '',
        delegated: { clipping: 'e2e', fps: 'gate' },
        gaps: [],
      };

      if (rule.enterable && !row.enterable) {
        row.gaps.push('不可进入（HALL_ENTRIES 无门槛）');
      }
      if (row.props < rule.props) {
        row.gaps.push(`主题陈设 ${row.props} < ${rule.props}（${grade} 级）`);
      }
      if (layout && row.memoryPoints < rule.memoryPoints) {
        row.gaps.push(`记忆点 ${row.memoryPoints} < ${rule.memoryPoints}（${grade} 级）`);
      }
      if (rule.screen && screenId === null) {
        row.gaps.push('缺业务屏风（SCREEN_HALL 无登记）');
      }
      if (!row.screenConsistent) {
        row.gaps.push(
          `布局屏风 ${layout?.screen?.screenId ?? '无'} ≠ 注册表 ${screenId ?? '无'}`,
        );
      }
      if (!row.layoutRefsOk) {
        row.gaps.push('布局引用不闭合（入口/陈设/屏风房间缺失）');
      }
      if (row.i18nName === '' || row.i18nSub === '') {
        row.gaps.push('i18n 缺英文名或副题');
      }
      return row;
    });
}

/** 全部缺项拍平，便于断言与报表：`nodeKey 缺项` */
export function acceptanceGaps(rows: readonly AcceptanceRow[]): string[] {
  return rows.flatMap((row) => row.gaps.map((gap) => `${row.nodeKey}: ${gap}`));
}

/** 按等级汇总座数，报表开头用 */
export function gradeCounts(rows: readonly AcceptanceRow[]): Record<AcceptanceGrade, number> {
  const counts: Record<AcceptanceGrade, number> = { S: 0, A: 0, B: 0, C: 0, D: 0 };
  for (const row of rows) {
    counts[row.grade] += 1;
  }
  return counts;
}

/** 矩阵渲染成 markdown 表（`docs/reviews` 里的验收单由它生成，避免与代码漂移） */
export function renderAcceptanceTable(rows: readonly AcceptanceRow[]): string {
  const head =
    '| 建筑 | 分区 | 级 | 可进入 | 陈设 | 记忆点 | 业务屏风 | 独立布局 | i18n | 穿模 | FPS | 结论 |\n' +
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |';
  const body = rows.map((row) => {
    const mark = (ok: boolean) => (ok ? '✅' : '❌');
    const screen = row.screenId ?? (row.grade === 'D' ? '豁免（D 级）' : '—');
    const layout = row.layoutRooms > 0 ? `${row.layoutRooms} 间` : '通用厅壳';
    const verdict = row.gaps.length === 0 ? '通过' : row.gaps.join('；');
    return `| ${row.name} \`${row.nodeKey}\` | ${row.zone} | ${row.grade} | ${mark(row.enterable)} | ${row.props} | ${row.memoryPoints} | ${screen} | ${layout} | ${mark(row.i18nName !== '' && row.i18nSub !== '')} | e2e | gate | ${verdict} |`;
  });
  return [head, ...body].join('\n');
}

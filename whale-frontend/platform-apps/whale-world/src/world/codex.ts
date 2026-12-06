/**
 * 城印图鉴（P4.4）：进过一座殿，就在本地图鉴里收一枚该殿的印。
 *
 * <p>不接业务数据：图鉴只记「进过哪些殿」，与角色档案、任务、曲牌、信件
 * 各用一个本地键。读写失败一律吞掉——少一枚印章不该影响进城。</p>
 *
 * <p>目录直接取自城市布局：皇城 11（主殿 + 十座配殿阁）、内城 12 坊、外城 9 处，
 * 共 32 枚。东厢房是坊内耳房，不单独成印。</p>
 */

import { DISTRICTS, MAIN_HALL, PALACES, SIDE_HALLS } from './layout';

/** 本地存档键：与曲牌、典籍、信件、任务进度分开 */
const STORAGE_KEY = 'bww-codex';

export type CodexZone = 'royal' | 'inner' | 'outer';

export interface CodexStamp {
  nodeKey: string;
  /** 中文殿名，展示时过 ct() */
  name: string;
  zone: CodexZone;
}

const INNER_KEYS = new Set(DISTRICTS.map((item) => item.nodeKey));
const ROYAL_HALLS = [MAIN_HALL, ...SIDE_HALLS];
const OUTER_HALLS = PALACES.filter((item) => !INNER_KEYS.has(item.nodeKey));

function make(nodeKey: string, name: string, zone: CodexZone): CodexStamp {
  return { nodeKey, name, zone };
}

/** 32 枚城印：皇城 11 → 内城 12 → 外城 9 */
export const CODEX_STAMPS: readonly CodexStamp[] = [
  ...ROYAL_HALLS.map((hall) => make(hall.nodeKey, hall.name, 'royal')),
  ...PALACES.filter((hall) => INNER_KEYS.has(hall.nodeKey)).map((hall) =>
    make(hall.nodeKey, hall.name, 'inner'),
  ),
  ...OUTER_HALLS.map((hall) => make(hall.nodeKey, hall.name, 'outer')),
];

const CODEX_KEYS = new Set(CODEX_STAMPS.map((stamp) => stamp.nodeKey));

export interface CodexProgress {
  royal: { got: number; total: number };
  inner: { got: number; total: number };
  outer: { got: number; total: number };
  total: { got: number; total: number };
}

/** 最小存储接口，便于单测注入 */
export interface CodexStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** 读取已收城印的 nodeKey；内容损坏时当作空表。 */
export function readStamps(storage: CodexStorage): string[] {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

/** 是否已收某座殿的城印。 */
export function hasStamp(storage: CodexStorage, nodeKey: string): boolean {
  return readStamps(storage).includes(nodeKey);
}

/**
 * 收一枚城印。
 *
 * @returns 本次是否新收；已收、非图鉴目录、写入失败均返回 false
 */
export function markStamp(storage: CodexStorage, nodeKey: string): boolean {
  if (!CODEX_KEYS.has(nodeKey)) return false;
  const list = readStamps(storage);
  if (list.includes(nodeKey)) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify([...list, nodeKey]));
    return true;
  } catch {
    return false;
  }
}

/** 已收枚数（只数图鉴目录里的印，旧档残留的陌生 key 不计）。 */
export function stampCount(storage: CodexStorage): number {
  const owned = new Set(readStamps(storage));
  return CODEX_STAMPS.filter((stamp) => owned.has(stamp.nodeKey)).length;
}

/** 分区进度：皇城 / 内城 / 外城各自已收与总数。 */
export function codexProgress(storage: CodexStorage): CodexProgress {
  const owned = new Set(readStamps(storage));
  const progress: CodexProgress = {
    royal: { got: 0, total: 0 },
    inner: { got: 0, total: 0 },
    outer: { got: 0, total: 0 },
    total: { got: 0, total: 0 },
  };
  for (const stamp of CODEX_STAMPS) {
    const bucket = progress[stamp.zone];
    bucket.total += 1;
    progress.total.total += 1;
    if (owned.has(stamp.nodeKey)) {
      bucket.got += 1;
      progress.total.got += 1;
    }
  }
  return progress;
}

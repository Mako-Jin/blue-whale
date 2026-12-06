import { describe, expect, it } from 'vitest';
import {
  CODEX_STAMPS,
  codexProgress,
  hasStamp,
  markStamp,
  readStamps,
  stampCount,
  type CodexStorage,
} from './codex';

function storage(): CodexStorage & { dump(): string | null } {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    dump: () => map.get('bww-codex') ?? null,
  };
}

describe('codex 城印图鉴', () => {
  it('目录 32 枚：皇城 11 / 内城 12 / 外城 9，nodeKey 唯一', () => {
    expect(CODEX_STAMPS).toHaveLength(32);
    const zones = CODEX_STAMPS.reduce<Record<string, number>>((acc, stamp) => {
      acc[stamp.zone] = (acc[stamp.zone] ?? 0) + 1;
      return acc;
    }, {});
    expect(zones).toEqual({ royal: 11, inner: 12, outer: 9 });
    expect(new Set(CODEX_STAMPS.map((stamp) => stamp.nodeKey)).size).toBe(32);
    for (const stamp of CODEX_STAMPS) {
      expect(stamp.name.trim()).not.toBe('');
    }
  });

  it('进殿收印去重；未知入口（厢房等）不成印', () => {
    const store = storage();
    const first = CODEX_STAMPS[0].nodeKey;
    expect(hasStamp(store, first)).toBe(false);
    expect(markStamp(store, first)).toBe(true);
    expect(markStamp(store, first)).toBe(false);
    expect(hasStamp(store, first)).toBe(true);
    expect(stampCount(store)).toBe(1);

    expect(markStamp(store, 'hubu-hall-east-wing')).toBe(false);
    expect(markStamp(store, 'nope-hall')).toBe(false);
    expect(stampCount(store)).toBe(1);
  });

  it('分区进度与总进度按已收印计算，旧档陌生 key 不计', () => {
    const store = storage();
    const royal = CODEX_STAMPS.filter((stamp) => stamp.zone === 'royal');
    const inner = CODEX_STAMPS.filter((stamp) => stamp.zone === 'inner');
    markStamp(store, royal[0].nodeKey);
    markStamp(store, royal[1].nodeKey);
    markStamp(store, inner[0].nodeKey);
    store.setItem('bww-codex', JSON.stringify([...readStamps(store), 'stale-key']));

    const progress = codexProgress(store);
    expect(progress.royal).toEqual({ got: 2, total: 11 });
    expect(progress.inner).toEqual({ got: 1, total: 12 });
    expect(progress.outer).toEqual({ got: 0, total: 9 });
    expect(progress.total).toEqual({ got: 3, total: 32 });
    expect(stampCount(store)).toBe(3);
  });

  it('损坏存档按空表处理，写入失败静默返回 false', () => {
    const store = storage();
    store.setItem('bww-codex', '{not json');
    expect(readStamps(store)).toEqual([]);
    store.setItem('bww-codex', '{"not":"array"}');
    expect(readStamps(store)).toEqual([]);

    const broken: CodexStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(markStamp(broken, CODEX_STAMPS[0].nodeKey)).toBe(false);
  });
});

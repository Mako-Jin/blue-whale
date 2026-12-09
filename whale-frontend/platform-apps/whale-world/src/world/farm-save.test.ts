// 农庄本地存档单测：默认态、往返、损坏与旧版本回退、收获入仓与农事册。

import { describe, expect, it } from 'vitest';
import { emptyPlot, FARM_PLOT_COUNT } from './farm-plots';
import {
  FARM_STORAGE_KEY,
  emptyFarmStore,
  loadFarm,
  recordHarvest,
  saveFarm,
  type FarmStorage,
} from './farm-save';

function memoryStorage(
  initial: Record<string, string> = {},
): FarmStorage & { dump: Map<string, string> } {
  const map = new Map(Object.entries(initial));
  return {
    dump: map,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

describe('农庄存档', () => {
  it('没有存档时是 32 块空地', () => {
    const store = loadFarm(memoryStorage());
    expect(store.plots).toHaveLength(FARM_PLOT_COUNT);
    expect(store.plots.every((plot) => plot.cropId === null)).toBe(true);
    expect(store.granary).toEqual({});
    expect(store.album).toEqual([]);
  });

  it('写入再读出保持一致', () => {
    const storage = memoryStorage();
    const store = emptyFarmStore();
    store.plots[0] = { cropId: 'qingcai', plantedAt: 1234, wateredAt: 2000 };
    store.granary.qingcai = 2;
    store.album.push('qingcai');
    saveFarm(storage, store);

    const loaded = loadFarm(storage);
    expect(loaded.plots[0]).toEqual({ cropId: 'qingcai', plantedAt: 1234, wateredAt: 2000 });
    expect(loaded.granary.qingcai).toBe(2);
    expect(loaded.album).toEqual(['qingcai']);
  });

  it('损坏 JSON 与旧版本都回退为空档，不抛错', () => {
    expect(loadFarm(memoryStorage({ [FARM_STORAGE_KEY]: '{oops' })).plots[0]).toEqual(emptyPlot());
    expect(
      loadFarm(memoryStorage({ [FARM_STORAGE_KEY]: JSON.stringify({ version: 0, plots: [] }) }))
        .plots,
    ).toHaveLength(FARM_PLOT_COUNT);
  });

  it('隐私模式下读写都是空操作', () => {
    const store = emptyFarmStore();
    expect(() => saveFarm(null, store)).not.toThrow();
    expect(loadFarm(null).plots).toHaveLength(FARM_PLOT_COUNT);
  });

  it('收获累加粮仓，农事册只记首次', () => {
    const store = emptyFarmStore();
    expect(recordHarvest(store, 'qingcai', 2)).toBe(true);
    expect(recordHarvest(store, 'qingcai', 3)).toBe(false);
    expect(store.granary.qingcai).toBe(5);
    expect(store.album).toEqual(['qingcai']);
    expect(recordHarvest(store, 'nope', 1)).toBe(false);
  });
});

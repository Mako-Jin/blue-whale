import { describe, expect, it } from 'vitest';
import { DISTRICTS } from './layout';
import { NPCS, createNpcs, withinHours } from './npc';
import { TEA_HOUSE } from './tea-house';

describe('皇城仪仗与侍卫站位（P1.9）', () => {
  it('御道两侍卫、殿前两仪仗均为单点站位，且落在皇城墙内', () => {
    const ids = ['guard-lu', 'guard-bai', 'banner-zhou', 'banner-zheng'];
    for (const id of ids) {
      const def = NPCS.find((n) => n.id === id);
      expect(def, id).toBeDefined();
      if (!def) continue;
      expect(def.route).toHaveLength(1);
      expect(def.speed).toBe(0);
      const [x, z] = def.route[0];
      expect(Math.hypot(x, z)).toBeLessThan(30);
    }
  });

  it('新增 NPC 的 id 与姓名不与既有 NPC 重复', () => {
    const ids = NPCS.map((n) => n.id);
    const names = NPCS.map((n) => n.name);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('十二坊掌柜/书吏（P2.6）', () => {
  it('每坊一名单点站位的掌柜，落在坊门内前庭', () => {
    const stewards = NPCS.filter((n) => n.id.startsWith('steward-'));
    expect(stewards).toHaveLength(DISTRICTS.length);
    for (const district of DISTRICTS) {
      const def = NPCS.find((n) => n.id === `steward-${district.nodeKey}`);
      expect(def, district.nodeKey).toBeDefined();
      if (!def) continue;
      expect(def.route).toHaveLength(1);
      expect(def.speed).toBe(0);
      const [x, z] = def.route[0];
      // 局部站位 (-3.0, 9.8) 距坊心 10.25 米，必须在坊域内
      expect(Math.hypot(x - district.x, z - district.z)).toBeLessThan(12);
    }
  });

  it('58 米外的 NPC 整组隐藏，走近后恢复', () => {
    const def = NPCS.find((n) => n.id === 'guard-lu');
    expect(def).toBeDefined();
    if (!def) return;
    const npcs = createNpcs([def]);
    try {
      npcs.setViewer(0, 0);
      npcs.update(0.16, () => 0);
      expect(npcs.list[0].handle.group.visible).toBe(true);
      npcs.setViewer(200, 200);
      npcs.update(0.16, () => 0);
      expect(npcs.list[0].handle.group.visible).toBe(false);
    } finally {
      npcs.dispose();
    }
  });
});

describe('NPC 昼夜作息（P4.5）', () => {
  it('时段判定支持跨夜，from === to 视为全天', () => {
    expect(withinHours(22, 18, 5)).toBe(true);
    expect(withinHours(2, 18, 5)).toBe(true);
    expect(withinHours(6, 18, 5)).toBe(false);
    expect(withinHours(12, 6, 18)).toBe(true);
    expect(withinHours(19, 6, 18)).toBe(false);
    expect(withinHours(3, 8, 8)).toBe(true);
  });

  it('更夫入夜巡城、货郎入夜收摊、仪仗入夜换守', () => {
    const peddler = NPCS.find((n) => n.id === 'peddler-chen');
    const watcher = NPCS.find((n) => n.id === 'watcher-luan');
    const zhou = NPCS.find((n) => n.id === 'banner-zhou');
    expect(peddler?.schedule?.route).toHaveLength(1);
    expect(watcher?.route).toHaveLength(1);
    expect(watcher?.schedule?.route).toHaveLength(4);
    expect(zhou?.schedule?.route).toEqual([[-4.2, 22]]);

    const npcs = createNpcs([peddler!, watcher!, zhou!]);
    const routeOf = (id: string) => npcs.list.find((n) => n.def.id === id)?.route;
    try {
      // 白天：货郎走御道，更夫在更楼，仪仗守殿前
      npcs.setTime(12 / 24);
      expect(routeOf('peddler-chen')).toHaveLength(2);
      expect(routeOf('watcher-luan')).toHaveLength(1);
      expect(routeOf('banner-zhou')).toEqual([[-8.5, 5.2]]);

      // 夜里：货郎收摊、更夫巡城、仪仗换守皇城门
      npcs.setTime(22 / 24);
      expect(routeOf('peddler-chen')).toHaveLength(1);
      expect(routeOf('watcher-luan')).toHaveLength(4);
      expect(routeOf('banner-zhou')).toEqual([[-4.2, 22]]);
      const zhouRt = npcs.list.find((n) => n.def.id === 'banner-zhou');
      npcs.update(0.016, () => 0);
      expect(zhouRt?.pos.x).toBeCloseTo(-4.2, 3);
      expect(zhouRt?.pos.z).toBeCloseTo(22, 3);
    } finally {
      npcs.dispose();
    }
  });
});

describe('外城茶楼茶博士（P3.4）', () => {
  it('单点站在柜台前，面向一层茶座', () => {
    const def = NPCS.find((n) => n.id === 'keeper-tea');
    expect(def).toBeDefined();
    if (!def) return;

    expect(def.route).toHaveLength(1);
    expect(def.speed).toBe(0);
    expect(def.yaw).toBe(0);
    const [x, z] = def.route[0];
    // 茶楼局部 (0, 1.6)：在柜台前、台基范围内
    expect(Math.hypot(x - TEA_HOUSE.x, z - TEA_HOUSE.z)).toBeLessThan(6);

    const npcs = createNpcs([def]);
    try {
      npcs.update(0.2, () => 0);
      expect(npcs.list[0].pos.y).toBeCloseTo(0, 5);
      expect(npcs.list[0].handle.group.rotation.y).toBeCloseTo(0, 5);
    } finally {
      npcs.dispose();
    }
  });
});

describe('乐坊琴师 NPC', () => {
  it('单点站位，补足台面高度并朝向看台外', () => {
    const def = NPCS.find((n) => n.id === 'musician-yue');
    expect(def).toBeDefined();
    if (!def) return;

    expect(def.route).toHaveLength(1);
    expect(def.yOffset).toBeGreaterThan(1);

    const npcs = createNpcs([def]);
    try {
      npcs.update(0.2, () => 0);
      const rt = npcs.list[0];
      // 戏台台板顶面 1.12 米：脚不能陷进台基
      expect(rt.pos.y).toBeCloseTo(1.12, 5);
      expect(rt.pos.x).toBeCloseTo(23.45, 2);
      expect(rt.pos.z).toBeCloseTo(87.51, 2);
      expect(rt.handle.group.rotation.y).toBeCloseTo(-2.88, 2);
    } finally {
      npcs.dispose();
    }
  });
});

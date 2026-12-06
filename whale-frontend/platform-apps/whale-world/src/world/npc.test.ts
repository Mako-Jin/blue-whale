import { describe, expect, it } from 'vitest';
import { DISTRICTS } from './layout';
import { NPCS, createNpcs } from './npc';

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

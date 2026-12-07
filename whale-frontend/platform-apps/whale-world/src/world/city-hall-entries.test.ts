/**
 * 殿门槛目录与屏风归属（P5.2 第二十二片）。
 *
 * <p>断言的都是「少一行就会静默少一座殿」的事：主殿 / 十二坊厢房有没有进目录、
 * 按 Enter 时最近的是不是脚下这座、屏风会不会认错殿。</p>
 */
import { describe, expect, it } from 'vitest';
import { HALL_ENTRIES, SCREEN_HALL, entryNear, screenForHall } from './city-hall-entries';
import { MAIN_HALL, PALACES } from './layout';
import type { ScreenHandle } from './screen';

describe('city-hall-entries 门槛目录', () => {
  it('包含主殿与每一座宫殿，nodeKey 不重复', () => {
    const keys = HALL_ENTRIES.map((e) => e.nodeKey);
    expect(keys).toContain(MAIN_HALL.nodeKey);
    for (const p of PALACES) expect(keys).toContain(p.nodeKey);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('十二坊东厢房各有一条（nodeKey 带 -east-wing）', () => {
    expect(HALL_ENTRIES.filter((e) => e.nodeKey.endsWith('-east-wing'))).toHaveLength(12);
  });

  it('每条门槛都有有限位姿与殿名', () => {
    for (const e of HALL_ENTRIES) {
      expect(Number.isFinite(e.x)).toBe(true);
      expect(Number.isFinite(e.z)).toBe(true);
      expect(e.name.length).toBeGreaterThan(0);
    }
  });
});

describe('city-hall-entries 最近门槛', () => {
  const entries = [
    { nodeKey: 'a', name: 'A', sub: '', x: 0, z: 0, yaw: 0, accent: 0 },
    { nodeKey: 'b', name: 'B', sub: '', x: 10, z: 0, yaw: 0, accent: 0 },
  ];

  it('取半径内最近的一座，半径外返回 null', () => {
    expect(entryNear(9, 0, 6.5, entries)?.nodeKey).toBe('b');
    expect(entryNear(5, 0, 6.5, entries)?.nodeKey).toBe('a');
    expect(entryNear(30, 30, 6.5, entries)).toBeNull();
  });

  it('半径是严格小于：正好站在边界上不接', () => {
    expect(entryNear(4, 0, 4, entries)).toBeNull();
    expect(entryNear(3.9, 0, 4, entries)?.nodeKey).toBe('a');
  });

  it('默认用全量目录：站在主殿门槛上就返回主殿', () => {
    const main = HALL_ENTRIES.find((e) => e.nodeKey === MAIN_HALL.nodeKey)!;
    expect(entryNear(main.x + 0.2, main.z - 0.2, 6.5)?.nodeKey).toBe(MAIN_HALL.nodeKey);
  });
});

describe('city-hall-entries 屏风归属', () => {
  const sentinel = {} as ScreenHandle;
  const screens = {
    get: (id: string) => (id === 'shushu' ? sentinel : null),
  };

  it('登记的殿能取回自己的业务屏风', () => {
    expect(SCREEN_HALL.shushu).toBe('shushu-hall');
    expect(screenForHall(screens, { nodeKey: 'shushu-hall' })).toBe(sentinel);
  });

  it('没登记的殿与取不到屏风时都返回 null', () => {
    /* 表里没有的殿：不能猜一块屏风给它（猜错就是「进了户部写兵部」） */
    expect(screenForHall(screens, { nodeKey: 'no-such-hall' })).toBeNull();
    /* 表里有、但该屏风当前不存在（未 setup 或已销毁）：同样返回 null */
    expect(screenForHall(screens, { nodeKey: 'hubu-hall' })).toBeNull();
  });

  it('每个屏风 id 只指向一座殿（反查不歧义）', () => {
    const byNode = new Map<string, string[]>();
    for (const [screenId, nodeKey] of Object.entries(SCREEN_HALL)) {
      byNode.set(nodeKey, [...(byNode.get(nodeKey) ?? []), screenId]);
    }
    for (const [nodeKey, ids] of byNode) {
      expect(ids, `${nodeKey} 只能有 1 块业务屏风`).toHaveLength(1);
    }
  });
});

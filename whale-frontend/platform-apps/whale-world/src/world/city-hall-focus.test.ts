import { describe, expect, it, vi } from 'vitest';
import { createHallOpener, pickHallCardIndex } from './city-hall-focus';
import type { HallFocusPalace } from './city-hall-focus';
import type { XZ } from './proximity';

function palace(nodeKey: string, x: number, z: number): HallFocusPalace {
  return { nodeKey, x, z };
}

const ORIGIN: XZ = { x: 0, z: 0 };

describe('pickHallCardIndex', () => {
  it('一张卡都没开：回第一厅', () => {
    expect(pickHallCardIndex([], [palace('a', 0, 0)], ORIGIN)).toBe(0);
  });

  it('卡片与宫殿一个都对不上：回第一厅', () => {
    const palaces = [palace('a', 1, 0), palace('b', 2, 0)];
    expect(pickHallCardIndex(['x', 'y'], palaces, ORIGIN)).toBe(0);
  });

  it('返回的是卡片序号，不是宫殿序号', () => {
    /* 卡片顺序 [c, a, b]，宫殿顺序 [a, b, c]：玩家站在 c 脚边。
       c 在卡片表里是第 0 张、在宫殿表里是第 3 个——这里必须是 0，
       否则厅里会翻到隔壁那间（画面只表现为"开错了厅"，不会报错）。 */
    const cardKeys = ['c', 'a', 'b'];
    const palaces = [palace('a', 100, 0), palace('b', 200, 0), palace('c', 0.5, 0)];
    expect(pickHallCardIndex(cardKeys, palaces, ORIGIN)).toBe(0);
  });

  it('最近的殿没开卡：跳过它，取次近的已开卡殿', () => {
    const cardKeys = ['far'];
    const palaces = [palace('near-not-open', 1, 0), palace('far', 40, 0)];
    expect(pickHallCardIndex(cardKeys, palaces, ORIGIN)).toBe(0);
  });

  it('最近的殿开卡在第三张：返回 2（而不是回第一厅）', () => {
    const cardKeys = ['p', 'q', 'r'];
    const palaces = [palace('p', 90, 0), palace('q', 80, 0), palace('r', 2, 0)];
    expect(pickHallCardIndex(cardKeys, palaces, ORIGIN)).toBe(2);
  });

  it('等距时取宫殿表里靠前的那个（与 nearestBy 同口径）', () => {
    const cardKeys = ['west', 'east'];
    const palaces = [palace('west', -5, 0), palace('east', 5, 0)];
    expect(pickHallCardIndex(cardKeys, palaces, ORIGIN)).toBe(0);
    // 顺序一换，结果跟着换——说明是"先到先得"而不是随便挑一个
    expect(pickHallCardIndex(cardKeys, [palaces[1], palaces[0]], ORIGIN)).toBe(1);
  });

  it('站在殿坐标上：开那一厅', () => {
    const cardKeys = ['a', 'b'];
    const palaces = [palace('a', 30, 30), palace('b', 0, 0)];
    expect(pickHallCardIndex(cardKeys, palaces, { x: 0, z: 0 })).toBe(1);
  });

  it('距离用水平面算（不含高度）', () => {
    // 3-4-5 直角三角形：只给 x/z 时距离就是 5，与宫殿表里最近的仍是 b
    const cardKeys = ['a', 'b'];
    const palaces = [palace('a', 3, 4), palace('b', 20, 0)];
    expect(pickHallCardIndex(cardKeys, palaces, ORIGIN)).toBe(0);
  });
});

describe('createHallOpener', () => {
  it('每次进厅都现取卡片键名，不用安装时的快照', () => {
    let keys: string[] = ['a'];
    const open = vi.fn();
    const enter = createHallOpener({
      cardKeys: () => keys,
      palaces: [palace('a', 50, 0), palace('b', 1, 0)],
      playerPos: () => ORIGIN,
      open,
    });
    enter();
    expect(open).toHaveBeenLastCalledWith(0);
    // 权限变了、b 的卡开出来了：同一个入口下一次就该开 b 那一厅（第 1 张）
    keys = ['a', 'b'];
    enter();
    expect(open).toHaveBeenLastCalledWith(1);
  });

  it('没有卡片时仍然调 open(0)，由开厅方自己决定能不能开', () => {
    const open = vi.fn();
    const enter = createHallOpener({
      cardKeys: () => [],
      palaces: [palace('a', 1, 0)],
      playerPos: () => ORIGIN,
      open,
    });
    enter();
    expect(open).toHaveBeenCalledWith(0);
  });

  it('玩家位置也是现取的（走两步再进厅，开的是新位置那一厅）', () => {
    let at: XZ = { x: 0, z: 0 };
    const open = vi.fn();
    const enter = createHallOpener({
      cardKeys: () => ['a', 'b'],
      palaces: [palace('a', 0, 0), palace('b', 60, 0)],
      playerPos: () => at,
      open,
    });
    enter();
    expect(open).toHaveBeenLastCalledWith(0);
    at = { x: 60, z: 0 };
    enter();
    expect(open).toHaveBeenLastCalledWith(1);
  });
});

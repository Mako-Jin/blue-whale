import { describe, expect, it } from 'vitest';
import { hashOf, peerAppearance, PeerRegistry, type PeerState } from './peers';

const peer = (id: string, over: Partial<PeerState> = {}): PeerState => ({
  id,
  name: id,
  x: 0,
  z: 0,
  yaw: 0,
  speed: 0,
  ...over,
});

describe('peers', () => {
  it('hashOf 对同一输入恒定，对相似输入分散', () => {
    expect(hashOf('alpha')).toBe(hashOf('alpha'));
    expect(hashOf('alpha')).not.toBe(hashOf('alphb'));
    expect(hashOf('')).toBe(0);
    // 结果恒非负（后面直接拿去做取模）
    for (const id of ['a', 'abc', '玩家-1', 'zzzzzzzzzzzz']) {
      expect(hashOf(id)).toBeGreaterThanOrEqual(0);
    }
  });

  it('形象差异由 id 派生且落在合法取值内', () => {
    const a = peerAppearance('玩家-1');
    expect(a).toEqual(peerAppearance('玩家-1'));
    expect(a.hairStyle).toBeGreaterThanOrEqual(0);
    expect(a.hairStyle).toBeLessThanOrEqual(2);
    expect([0, 1]).toContain(a.accessory);
    expect(typeof a.beard).toBe('boolean');
  });

  describe('PeerRegistry', () => {
    function registry() {
      const created: string[] = [];
      const placed: string[] = [];
      const destroyed: string[] = [];
      const reg = new PeerRegistry<string>({
        create: (p) => {
          created.push(p.id);
          return p.id;
        },
        place: (item, p) => {
          placed.push(`${item}:${p.x}`);
        },
        destroy: (item) => {
          destroyed.push(item);
        },
      });
      return { reg, created, placed, destroyed };
    }

    it('首次同步只新建在场的人，并在建好后立刻摆一次位置', () => {
      const { reg, created, placed } = registry();
      reg.sync([peer('a', { x: 1 }), peer('b', { x: 2 })], 0.016);
      expect(created).toEqual(['a', 'b']);
      expect(placed).toEqual(['a:1', 'b:2']);
      expect(reg.size).toBe(2);
    });

    it('第二帧不重复建模，只更新位置', () => {
      const { reg, created, placed } = registry();
      reg.sync([peer('a')], 0.016);
      reg.sync([peer('a', { x: 9 })], 0.016);
      expect(created).toEqual(['a']);
      expect(placed).toEqual(['a:0', 'a:9']);
    });

    it('离场即回收，且不会重复回收', () => {
      const { reg, destroyed } = registry();
      reg.sync([peer('a'), peer('b')], 0.016);
      reg.sync([peer('a')], 0.016);
      expect(destroyed).toEqual(['b']);
      expect(reg.get('b')).toBeUndefined();
      reg.sync([peer('a')], 0.016);
      expect(destroyed).toEqual(['b']);
    });

    it('clear 回收全部（卸载场景用）', () => {
      const { reg, destroyed } = registry();
      reg.sync([peer('a'), peer('b')], 0.016);
      reg.clear();
      expect(destroyed.sort()).toEqual(['a', 'b']);
      expect(reg.size).toBe(0);
    });
  });
});

import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SEASON_GROUND_TINT } from './climate';
import { createSeasonTint } from './city-season-tint';
import type { SeasonCrowns } from './city-season-tint';

/** 四季基色：只用"彼此差得远"的红/绿/蓝/黄，便于断言换季确实换了色 */
function baseColors(): THREE.Color[] {
  return [0x00ff00, 0x228822, 0xff8800, 0xddeeff].map((hex) => new THREE.Color(hex));
}

interface FakeCrowns {
  crowns: SeasonCrowns;
  /** 每次 setColorAt 的入参（顺序即调用顺序） */
  writes: Array<{ index: number; color: THREE.Color }>;
  /** 事件序：`set:0` / `dirty:true` … */
  log: string[];
  /** 当前的 needsUpdate（读的是同一个 getter） */
  dirty: () => boolean;
  /** 把 instanceColor 变成 null（模拟 three 还没惰性建出来） */
  dropInstanceColor: () => void;
}

function fakeCrowns(count = 3): FakeCrowns {
  const writes: Array<{ index: number; color: THREE.Color }> = [];
  const log: string[] = [];
  let flag = false;
  let hasInstanceColor = true;
  const instanceColor = {
    get needsUpdate() {
      return flag;
    },
    set needsUpdate(v: boolean) {
      flag = v;
      log.push(`dirty:${v}`);
    },
  };
  const crowns: SeasonCrowns = {
    count,
    setColorAt: (index, color) => {
      writes.push({ index, color });
      log.push(`set:${index}`);
    },
    get instanceColor() {
      return hasInstanceColor ? instanceColor : null;
    },
  };
  return {
    crowns,
    writes,
    log,
    dirty: () => flag,
    dropInstanceColor: () => {
      hasInstanceColor = false;
    },
  };
}

/** 假地面：只记录写过哪些 hex */
function fakeGround() {
  const hexes: number[] = [];
  return {
    hexes,
    ground: {
      material: {
        color: {
          setHex: (hex: number) => {
            hexes.push(hex);
          },
        },
      },
    },
  };
}

function setup(seasonIndex = 0, count = 3) {
  let season = seasonIndex;
  const fake = fakeCrowns(count);
  const { hexes, ground } = fakeGround();
  const scratch = new THREE.Color();
  const apply = createSeasonTint({
    season: () => season,
    gardens: { colorSeason: baseColors(), crowns: fake.crowns },
    ground,
    scratch,
  });
  return {
    apply,
    scratch,
    hexes,
    setSeason: (n: number) => {
      season = n;
    },
    ...fake,
  };
}

describe('createSeasonTint', () => {
  it('每棵树都染一次，索引从 0 到 count-1', () => {
    const h = setup(0, 4);
    h.apply();
    expect(h.writes.map((w) => w.index)).toEqual([0, 1, 2, 3]);
  });

  it('染完显式置脏，且排在所有 setColorAt 之后', () => {
    const h = setup(0, 2);
    h.apply();
    // 顺序即不变量：先写完 CPU 侧数组，再告诉 GPU"这批要重传"
    expect(h.log).toEqual(['set:0', 'set:1', 'dirty:true']);
    expect(h.dirty()).toBe(true);
  });

  it('instanceColor 还没建出来（首次进城）时不抛，也不写脏标记', () => {
    const h = setup(0, 2);
    h.dropInstanceColor();
    expect(() => h.apply()).not.toThrow();
    expect(h.log).toEqual(['set:0', 'set:1']);
  });

  it('地面换成当季的颜色', () => {
    const h = setup(0);
    for (const s of [0, 1, 2, 3]) {
      h.setSeason(s);
      h.apply();
    }
    expect(h.hexes).toEqual([...SEASON_GROUND_TINT]);
  });

  it('同一季候两次染色结果一致（颜色是确定的，不是每帧随机）', () => {
    const h = setup(2);
    h.apply();
    const first = h.writes.map((w) => w.color.getHex());
    h.writes.length = 0;
    h.apply();
    expect(h.writes.map((w) => w.color.getHex())).toEqual(first);
  });

  it('换季后再调，树冠颜色确实变了（不是一直停在第一次那季）', () => {
    const h = setup(0);
    h.apply();
    const spring = h.writes.map((w) => w.color.getHex());
    h.writes.length = 0;
    h.setSeason(2);
    h.apply();
    const autumn = h.writes.map((w) => w.color.getHex());
    expect(autumn).not.toEqual(spring);
  });

  it('复用同一个临时色对象（不在换季那一帧给每棵树 new 一个）', () => {
    const h = setup(0, 3);
    h.apply();
    const refs = new Set(h.writes.map((w) => w.color));
    expect(refs.size).toBe(1);
    expect([...refs][0]).toBe(h.scratch);
  });

  it('一棵树都没有时不抛（植被被裁掉的低画质档）', () => {
    const h = setup(0, 0);
    expect(() => h.apply()).not.toThrow();
    expect(h.writes).toEqual([]);
    // 没有实例色也要走完置脏（three 那边是幂等的），地面照常换色
    expect(h.hexes).toEqual([SEASON_GROUND_TINT[0]]);
  });

  it('季候越界时退到春季，不会把 undefined 塞进颜色', () => {
    const h = setup(9);
    expect(() => h.apply()).not.toThrow();
    expect(h.hexes).toEqual([SEASON_GROUND_TINT[0]]);
    expect(h.writes).toHaveLength(3);
    for (const w of h.writes) {
      expect(Number.isFinite(w.color.r)).toBe(true);
    }
  });
});

import { describe, expect, it } from 'vitest';
import * as THREE from 'three';

import { createHallWarm, HALL_WARM_RADIUS } from './city-hall-warm';
import { entryToIndoor, type HallEntry } from './city-hall-entries';

/** 一座门槛的替身（只填判定用得到的字段） */
function entry(nodeKey: string, x: number, z: number): HallEntry {
  return { nodeKey, name: nodeKey, sub: '', x, z, yaw: 0, accent: 0x7a2f28 };
}

/** 渲染器替身：只记「渲过几帧」与两个计数差异，不碰 WebGL */
function fakeRenderer() {
  const state = { renders: 0, textures: 3, programs: 5, resets: 0, shadowNeeds: false };
  const renderer = {
    shadowMap: {
      get needsUpdate() {
        return state.shadowNeeds;
      },
      set needsUpdate(v) {
        state.shadowNeeds = v;
      },
    },
    info: {
      memory: {
        get textures() {
          return state.textures;
        },
      },
      get programs() {
        return new Array(state.programs).fill(null);
      },
      reset: () => {
        state.resets += 1;
      },
    },
    getRenderTarget: () => null,
    setRenderTarget: () => undefined,
    render: () => {
      state.renders += 1;
      // 真渲染会编译新程序、上传新贴图：替身按「首次渲染」模拟一次
      if (state.renders === 1) {
        state.programs += 2;
        state.textures += 1;
      }
    },
  };
  return { renderer: renderer as unknown as THREE.WebGLRenderer, state };
}

function harness(opts: { indoors?: boolean } = {}) {
  const calls: { present: string[]; cityVisible: boolean[] } = { present: [], cityVisible: [] };
  const group = { visible: false };
  const interior = {
    group: group as unknown as THREE.Group,
    present: (spec: { nodeKey: string }) => calls.present.push(spec.nodeKey),
    spawn: () => ({ x: 0, z: 594, yaw: Math.PI }),
  } as unknown as Parameters<typeof createHallWarm>[0]['interior'];
  const { renderer, state } = fakeRenderer();
  const player = { pos: { x: 0, z: 0 } };
  const warm = createHallWarm({
    interior,
    renderer,
    scene: new THREE.Scene(),
    renderScope: { apply: (cityVisible) => calls.cityVisible.push(cityVisible) },
    player,
    indoor: () => opts.indoors ?? false,
    entries: [HUBU, OTHER],
    radius: 15,
    cooldownMs: 0,
  });
  return { warm, calls, state, player, group };
}

const HUBU = entry('hubu-hall', 0, 600);
const OTHER = entry('libu-hall', 0, 680);

describe('殿内预热（P5.3 第十二片）', () => {
  it('默认半径 12 米：出生点（离最近门槛 14.5 米）必须在圈外，开局不预热', () => {
    expect(HALL_WARM_RADIUS).toBe(12);
    // 这条不是凑数：取 15 时出生点落在圈内，开局第一帧就预热，首屏与城中读数凭空多 1.45MB
    expect(HALL_WARM_RADIUS).toBeLessThan(14.5);
  });

  it('走不到 15 米内不预热：站在原地不动，一次都不画', () => {
    const h = harness();
    h.warm.tick();
    expect(h.calls.present).toEqual([]);
    expect(h.state.renders).toBe(0);
  });

  it('走进 15 米内：先 present 该殿，再按殿内口径渲一帧', () => {
    const h = harness();
    h.player.pos.x = HUBU.x;
    h.player.pos.z = HUBU.z - 10;
    h.warm.tick();
    expect(h.calls.present).toEqual(['hubu-hall']);
    expect(h.state.renders).toBe(1);
    expect(h.warm.stats().warmed).toBe('hubu-hall');
  });

  it('预热帧必须把城市侧隐掉再恢复（灯数不同就是另一套着色器）', () => {
    const h = harness();
    h.player.pos.z = 600;
    h.warm.tick();
    // 先隐（false）、渲完恢复（true）：顺序写反等于没隐
    expect(h.calls.cityVisible).toEqual([false, true]);
  });

  it('预热帧画完把渲染计数还回去，别污染主画面的 DC 读数', () => {
    const h = harness();
    h.player.pos.z = 600;
    h.warm.tick();
    expect(h.state.resets).toBe(1);
  });

  it('同一座殿不重复预热（站门口来回走不会每帧重画）', () => {
    const h = harness();
    h.player.pos.z = 600;
    h.warm.tick();
    h.warm.tick();
    h.warm.tick();
    expect(h.calls.present).toEqual(['hubu-hall']);
    expect(h.state.renders).toBe(1);
  });

  it('换一座殿才再预热一次，统计跟着涨', () => {
    const h = harness();
    h.player.pos.z = 600;
    h.warm.tick();
    // 首次预热那一帧会真的编译/上传，统计要如实反映（这是判断「预热到底做了什么」的唯一读数）
    const first = h.warm.stats();
    expect(first.surfaces + first.programs).toBeGreaterThan(0);
    expect(first.lastMs).toBeGreaterThanOrEqual(0);

    h.player.pos.x = OTHER.x;
    h.player.pos.z = OTHER.z - 5; // 另一座门槛
    h.warm.tick();
    expect(h.warm.stats().count).toBe(first.count + 1);
  });

  it('已经在殿内就不再预热（厅已经在画了，再渲一帧纯属抢帧）', () => {
    const h = harness({ indoors: true });
    h.player.pos.z = 600;
    h.warm.tick();
    expect(h.calls.present).toEqual([]);
    expect(h.state.renders).toBe(0);
  });

  it('冷却期内不预热（走过一排殿不至于每座都卡一下）', () => {
    const interior = {
      group: { visible: false } as unknown as THREE.Group,
      present: () => undefined,
      spawn: () => ({ x: 0, z: 594, yaw: Math.PI }),
    } as unknown as Parameters<typeof createHallWarm>[0]['interior'];
    const { renderer } = fakeRenderer();
    const warm = createHallWarm({
      interior,
      renderer,
      scene: new THREE.Scene(),
      renderScope: { apply: () => undefined },
      player: { pos: { x: 0, z: 600 } },
      indoor: () => false,
      entries: [HUBU],
      cooldownMs: 60_000,
    });
    warm.tick();
    const after = warm.stats().count;
    warm.tick();
    expect(warm.stats().count).toBe(after);
  });

  it('预热与入殿用同一份「门槛 → 殿内身份」：幂等的 present 才判得等', () => {
    // 这里钉的是城市侧两处解析口径一致：只要有一处少一次 citySub，预热白做
    const spec = entryToIndoor(HUBU);
    expect(spec.nodeKey).toBe('hubu-hall');
    expect(spec).toHaveProperty('sub');
    expect(spec.accent).toBe(HUBU.accent);
  });
});

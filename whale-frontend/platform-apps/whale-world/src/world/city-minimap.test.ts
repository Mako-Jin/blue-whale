/**
 * 城图 / 殿内小地图接线（P5.2 第三十二片）。
 *
 * <p>这里不验画布像素，只钉三条节拍与路由：3 帧画一次、面板收起后整段跳过、
 * 殿内走厅堂平面且不碰城池图。</p>
 */
import { describe, expect, it } from 'vitest';
import { indoorMapGeometry, type IndoorMapHandle } from './indoor-map';
import type { MinimapGeometry, MinimapHandle } from './minimap';
import { createCityMinimap } from './city-minimap';

interface Point {
  x: number;
  z: number;
}

const GEOMETRY: MinimapGeometry = {
  half: 120,
  outer: 110,
  inner: 60,
  royal: 30,
  ring: 88,
  openings: 10,
  gates: [],
};

function harness(overrides: Partial<Parameters<typeof createCityMinimap>[0]> = {}) {
  const cityRenders: unknown[] = [];
  const indoorRenders: unknown[] = [];
  const log: string[] = [];
  const frames: (() => void)[] = [];
  let indoor = false;
  let npcs: Point[] = [{ x: 1, z: 2 }];
  let peers: Point[] = [{ x: 3, z: 4 }];
  const panelClasses: string[] = [];
  const panel = {
    classList: {
      toggle(cls: string) {
        panelClasses.push(cls);
      },
    },
  } as unknown as HTMLElement;
  const minimap: MinimapHandle = {
    render: (state) => cityRenders.push(state),
    resize: () => log.push('resize'),
    redraw: () => log.push('city-redraw'),
    geometry: () => GEOMETRY,
    dispose: () => log.push('city-dispose'),
  };
  const indoorMap: IndoorMapHandle = {
    render: (state) => indoorRenders.push(state),
    resize: () => log.push('indoor-resize'),
    redraw: () => log.push('indoor-redraw'),
    geometry: () => indoorMapGeometry(),
    dispose: () => log.push('indoor-dispose'),
  };
  const map = createCityMinimap({
    canvas: {} as HTMLCanvasElement,
    panel,
    indoor: () => indoor,
    player: () => ({ x: 5, z: 6, yaw: 0.5 }),
    lamp: () => ({ x: 11, z: 12 }),
    incense: () => ({ x: 13, z: 14 }),
    teaHouse: { x: 7, z: 8 },
    text: (text) => `T:${text}`,
    portals: [{ x: 1, z: 1, color: 0xffffff }],
    palaces: [{ x: 2, z: 2 }],
    npcs: () => npcs,
    peers: () => peers,
    requestFrame: (fn) => frames.push(fn),
    factories: { minimap: () => minimap, indoorMap: () => indoorMap },
    ...overrides,
  });
  return {
    map,
    cityRenders,
    indoorRenders,
    log,
    frames,
    panelClasses,
    setIndoor: (v: boolean) => {
      indoor = v;
    },
    setNpcs: (v: Point[]) => {
      npcs = v;
    },
    setPeers: (v: Point[]) => {
      peers = v;
    },
  };
}

describe('city-minimap 接线', () => {
  it('每 3 帧才画一次城图，地标与动态名单按当帧 getter 取', () => {
    const h = harness();
    h.map.update();
    h.map.update();
    expect(h.cityRenders).toHaveLength(0);
    h.map.update();
    expect(h.cityRenders).toHaveLength(1);
    expect(h.cityRenders[0]).toEqual({
      player: { x: 5, z: 6, yaw: 0.5 },
      landmarks: [{ x: 7, z: 8, label: 'T:茶' }],
      portals: [{ x: 1, z: 1, color: 0xffffff }],
      palaces: [{ x: 2, z: 2 }],
      npcs: [{ x: 1, z: 2 }],
      peers: [{ x: 3, z: 4 }],
    });
    h.setNpcs([{ x: 9, z: 9 }]);
    h.setPeers([]);
    h.map.update();
    h.map.update();
    h.map.update();
    expect(h.cityRenders[1]).toMatchObject({ npcs: [{ x: 9, z: 9 }], peers: [] });
  });

  it('殿内改画厅堂平面，且不再画城池图', () => {
    const h = harness();
    h.setIndoor(true);
    h.map.update();
    h.map.update();
    h.map.update();
    expect(h.indoorRenders).toEqual([
      { player: { x: 5, z: 6, yaw: 0.5 }, lamp: { x: 11, z: 12 }, incense: { x: 13, z: 14 } },
    ]);
    expect(h.cityRenders).toHaveLength(0);
  });

  it('收起面板后连节拍都不走；重新展开补一次 resize', () => {
    const h = harness();
    h.map.toggle();
    expect(h.map.visible()).toBe(false);
    expect(h.panelClasses).toEqual(['bww-hidden']);
    for (let i = 0; i < 4; i++) h.map.update();
    expect(h.cityRenders).toHaveLength(0);

    h.map.toggle();
    expect(h.map.visible()).toBe(true);
    expect(h.frames).toHaveLength(1);
    h.frames[0]();
    expect(h.log).toEqual(['resize']);
  });

  it('重绘与释放只碰到对应的句柄', () => {
    const h = harness();
    h.map.redraw();
    expect(h.log).toEqual(['city-redraw', 'indoor-redraw']);
    h.map.dispose();
    expect(h.log).toEqual(['city-redraw', 'indoor-redraw', 'city-dispose']);
    expect(h.map.geometry()).toEqual(GEOMETRY);
  });

  it('没有画布时整段静默：不出错、geometry 为 null', () => {
    const h = harness({ canvas: null });
    h.map.update();
    h.map.redraw();
    h.map.dispose();
    expect(h.cityRenders).toHaveLength(0);
    expect(h.indoorRenders).toHaveLength(0);
    expect(h.map.geometry()).toBeNull();
    h.map.toggle();
    expect(h.map.visible()).toBe(false);
  });
});

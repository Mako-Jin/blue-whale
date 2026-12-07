/**
 * 水波纹落点标记：状态机口径。
 *
 * <p>这几个断言正是 e2e 依赖的东西——「点了有回执 / 到了就消失 / 墙里的
 * 距标不会被随手清掉」。视觉好不好看只能靠截图，但状态机错了会让
 * `world-path.mjs` 变成随机红。</p>
 */
import { describe, expect, it } from 'vitest';
import { MARKER_DIAMETER, createWalkMarker } from './walk-marker';

/** 按 60fps 推进 n 帧 */
function tick(marker: ReturnType<typeof createWalkMarker>, frames: number, active: boolean) {
  for (let i = 0; i < frames; i += 1) {
    marker.update(1 / 60, i / 60, active);
  }
}

describe('walk-marker', () => {
  it('新建时不可见，盘面尺寸就是 MARKER_DIAMETER', () => {
    const marker = createWalkMarker();
    expect(marker.state().visible).toBe(false);
    const plane = marker.root.children[0] as unknown as {
      geometry: { parameters: { width: number } };
    };
    expect(plane.geometry.parameters.width).toBe(MARKER_DIAMETER);
  });

  it('show 之后立刻可见、落点对得上，且从 0 开始淡入', () => {
    const marker = createWalkMarker();
    marker.show(12.5, 0.3, -7.25);
    const st = marker.state();
    expect(st.visible).toBe(true);
    expect(st.x).toBe(12.5);
    expect(st.z).toBe(-7.25);
    expect(st.fade).toBeLessThan(0.05);

    tick(marker, 60, true);
    expect(marker.state().fade).toBeGreaterThan(0.95);
    expect(marker.state().opacity).toBeCloseTo(marker.state().fade, 2);
  });

  it('抵达（active=false）后自行淡出并隐藏，不会一直挂在那儿', () => {
    const marker = createWalkMarker();
    marker.show(0, 0, 0);
    tick(marker, 60, true);
    tick(marker, 120, false);
    const st = marker.state();
    // state() 保留两位小数，淡出阈值 0.02 落回来正好是 "0.02"
    expect(st.fade).toBeLessThanOrEqual(0.02);
    expect(st.visible).toBe(false);
  });

  it('hold 期间不淡出；释放后才淡出', () => {
    const marker = createWalkMarker();
    marker.show(3, 0, 3);
    marker.hold(true);
    tick(marker, 240, false);
    expect(marker.state().visible).toBe(true);
    expect(marker.state().fade).toBeGreaterThan(0.95);

    marker.hold(false);
    tick(marker, 120, false);
    expect(marker.state().visible).toBe(false);
  });

  it('水膜材质带 polygon offset：跟路面共面时也要压过地砖', () => {
    /* 2026-12-06 的"右键什么都没出来"就是这个：水膜在 y=0.06，环路也在 0.06、
       御道 0.065/0.07，整片水被路面盖住。状态机全绿，人眼一片空。
       抬高是 city-walk.ts 的事（那儿能读到 terrainHeight），这里只钉住材质这一半。 */
    const marker = createWalkMarker();
    const plane = marker.root.children[0] as unknown as {
      material: { polygonOffset: boolean; polygonOffsetUnits: number; depthWrite: boolean };
    };
    expect(plane.material.polygonOffset).toBe(true);
    expect(plane.material.polygonOffsetUnits).toBeLessThan(0);
    expect(plane.material.depthWrite).toBe(false);
  });
});

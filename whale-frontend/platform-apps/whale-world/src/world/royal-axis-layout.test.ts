import { describe, expect, it } from 'vitest';

import { collide, createBlockers } from './collision';
import { CITY_LAYOUT } from './layout';

describe('皇城中轴布局（P1.1）', () => {
  const axis = CITY_LAYOUT.royalAxis ?? [];

  it('中轴序列为午门 → 金水桥 → 太和门 → 广场 → 数枢殿 → 后寝 → 御花园', () => {
    expect(axis.map((node) => node.nodeKey)).toEqual([
      'wu-men',
      'jinshui-bridge',
      'taihe-gate',
      'court-plaza',
      'shushu-hall',
      'rear-hall',
      'imperial-garden',
    ]);
  });

  it('所有中轴节点落在 x=0，且从南到北 z 严格递减', () => {
    for (const node of axis) {
      expect(node.x, node.nodeKey).toBe(0);
    }
    for (let i = 1; i < axis.length; i += 1) {
      expect(axis[i].z, `${axis[i].nodeKey} 应在 ${axis[i - 1].nodeKey} 以北`).toBeLessThan(
        axis[i - 1].z,
      );
    }
  });

  it('后寝以 SCENERY 节点参与碰撞，尺寸与渲染台基匹配', () => {
    const rear = CITY_LAYOUT.buildings.find((node) => node.nodeKey === 'rear-hall');
    expect(rear?.nodeType).toBe('SCENERY');
    expect(rear?.x).toBe(0);
    expect(rear?.z).toBe(-20);
    expect(rear?.collider).toEqual({ halfX: 7, halfZ: 4.5 });
  });

  it('后寝挡人，御道 / 金水桥 / 广场 / 御花园可走', () => {
    const blockers = createBlockers();
    const rear = { x: 0, z: -20 };
    collide(blockers, rear);
    expect(rear.z).not.toBe(-20);

    for (const point of [
      { x: 0, z: 23.2 },
      { x: 0, z: 7 },
      { x: 0, z: -26.4 },
    ]) {
      const pos = { ...point };
      collide(blockers, pos);
      expect(pos).toEqual(point);
    }
  });
});

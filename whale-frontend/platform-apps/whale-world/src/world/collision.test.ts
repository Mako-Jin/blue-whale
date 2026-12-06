// 城池碰撞单测：钉死"城墙按门洞分段"与"旋转盒按局部坐标计算"两条最易静默失效的规则。
// 这两条一旦写错，编译、启动、类型检查都不报错——表现只是"门画着但走不过去"
// 或"相机在内城环路上被一路顶到贴脸"，只能靠断言发现。

import { describe, expect, it } from 'vitest';

import {
  WORLD_BOUND,
  camBlocked,
  collide,
  createBlockers,
  segmentBlocked,
  type Blocker,
} from './collision';
import { CITY_GEOMETRY, DISTRICTS, GATE_HALF } from './layout';

/** 造一个最小碰撞盒，默认当墙体用 */
function box(x: number, z: number, hx: number, hz: number, yaw?: number): Blocker {
  return { x, z, hx, hz, yaw, kind: 'wall' };
}

describe('collide 推出', () => {
  it('从最近的边推出轴对齐盒（这里 z 面更近）', () => {
    const pos = { x: 0.5, z: 0.1 };
    collide([box(0, 0, 2, 1)], pos);
    // 穿透 z 面更浅（|dz|-hz=-0.9 比 |dx|-hx=-1.5 浅），沿 z 推到边界
    expect(pos.z).toBeCloseTo(1, 6);
    expect(pos.x).toBeCloseTo(0.5, 6);
  });

  it('沿 x 面推出时只改 x', () => {
    const pos = { x: 1.9, z: 0 };
    collide([box(0, 0, 2, 1)], pos);
    expect(pos.x).toBeCloseTo(2, 6);
    expect(pos.z).toBeCloseTo(0, 6);
  });

  it('正中心用 sign(0)=1 落到 z 正边界，不会原地卡住', () => {
    const pos = { x: 0, z: 0 };
    collide([box(0, 0, 2, 1)], pos);
    expect(pos.z).toBeCloseTo(1, 6);
    expect(pos.x).toBeCloseTo(0, 6);
  });

  it('未穿透时位置保持不变', () => {
    const pos = { x: 5, z: 5 };
    collide([box(0, 0, 2, 1)], pos);
    expect(pos.x).toBe(5);
    expect(pos.z).toBe(5);
  });

  it('旋转盒按局部坐标推出：yaw=90° 时局部 x 面落到世界 z 方向', () => {
    const pos = { x: 10.5, z: 0 };
    collide([box(10, 0, 1, 3, Math.PI / 2)], pos);
    // 若忽略 yaw 按未旋转 AABB 算，会把点推到 z 方向之外；正确结果沿世界 +z 推出 x 不动
    expect(pos.x).toBeCloseTo(10.5, 6);
    expect(pos.z).toBeCloseTo(1, 6);
  });
});

describe('camBlocked 相机避让', () => {
  const rotBox = box(0, 0, 10, 1, Math.PI / 2);
  const axisBox = box(0, 0, 10, 1);

  it('缓冲范围内判遮挡，范围外放行', () => {
    expect(camBlocked([axisBox], 0, 0)).toBe(true);
    expect(camBlocked([axisBox], 0, 5)).toBe(false);
  });

  it('旋转盒按局部坐标判断，不能拿未旋转 AABB 近似', () => {
    // 90° 后长边沿 z：世界 (0,10) 落在盒内，世界 (10,0) 落在盒外
    expect(camBlocked([rotBox], 0, 10)).toBe(true);
    expect(camBlocked([rotBox], 10, 0)).toBe(false);
    // 对照：同一组坐标在未旋转盒上结论相反，证明上面确实用了旋转
    expect(camBlocked([axisBox], 10, 0)).toBe(true);
    expect(camBlocked([axisBox], 0, 10)).toBe(false);
  });
});

describe('segmentBlocked 屏风视线遮挡', () => {
  it('盒子横在中间判遮挡，盒子挪开后放行', () => {
    expect(segmentBlocked([box(0, 5, 3, 1)], 0, 0, 0, 10)).toBe(true);
    expect(segmentBlocked([box(0, 5, 3, 1)], 0, 0, 0, 2)).toBe(false);
  });

  it('起点落在盒内（相机贴墙）不判遮挡', () => {
    expect(segmentBlocked([box(0, 0, 3, 3)], 0, 0, 0, 20)).toBe(false);
  });

  it('终点落在盒内（屏风紧贴坊墙）不判遮挡', () => {
    // 屏风立在墙内侧 0.2m：盒包住终点，不能因此把屏风永久藏掉
    expect(segmentBlocked([box(0, 10, 5, 1)], 0, 0, 0, 10.2)).toBe(false);
  });

  it('旋转盒按局部坐标判断：90° 后挡的是世界 z 方向', () => {
    const rot = box(0, 0, 10, 1, Math.PI / 2);
    // 旋转后长边沿 z，从 (5,0) 沿 x 走到 (0,0) 会被挡住
    expect(segmentBlocked([rot], 5, 0, -5, 0)).toBe(true);
    // 沿 z 走则整段都在盒内，不判遮挡
    expect(segmentBlocked([rot], 0, -5, 0, 5)).toBe(false);
  });
});

describe('createBlockers 城墙按门洞切段', () => {
  it('三圈城墙各切 8 段（4 面 × 2 段），共 24 个墙体盒', () => {
    const walls = createBlockers().filter((b) => b.kind === 'wall');
    expect(walls).toHaveLength(24);
  });

  it('每坊 5 段坊墙（北/西/东整段 + 南面门洞两段）', () => {
    const districts = createBlockers().filter((b) => b.kind === 'district');
    expect(districts).toHaveLength(DISTRICTS.length * 5);
    // 坊墙必须是旋转盒，否则相邻两坊会被轴对齐 AABB 连成一片把坊门封死
    expect(districts.every((b) => typeof b.yaw === 'number')).toBe(true);
  });

  it('每坊两间厢房各一个旋转碰撞盒（P2.3）', () => {
    const wings = createBlockers().filter((b) => b.kind === 'wing');
    expect(wings).toHaveLength(DISTRICTS.length * 2);
    expect(wings.every((b) => typeof b.yaw === 'number')).toBe(true);
  });

  it('内城门洞中心可通行，贴墙点被推到墙外', () => {
    const blockers = createBlockers();
    const inner = CITY_GEOMETRY.innerWall;
    const gate = GATE_HALF.inner;

    const through = { x: 0, z: inner };
    collide(blockers, through);
    expect(through.x).toBeCloseTo(0, 6);
    expect(through.z).toBeCloseTo(inner, 6);

    // 门洞半宽之外、仍在墙段覆盖范围内
    const blocked = { x: gate + 10, z: inner };
    collide(blockers, blocked);
    expect(Math.abs(blocked.z)).toBeGreaterThan(inner);
    expect(blocked.x).toBeCloseTo(gate + 10, 6);
  });

  it('门洞中心不判相机遮挡，贴墙点判遮挡', () => {
    const blockers = createBlockers();
    const inner = CITY_GEOMETRY.innerWall;
    expect(camBlocked(blockers, 0, inner)).toBe(false);
    expect(camBlocked(blockers, GATE_HALF.inner + 10, inner)).toBe(true);
  });
});

describe('WORLD_BOUND', () => {
  it('比外城墙内收 1.5m，防止穿门后无限外扩', () => {
    expect(WORLD_BOUND).toBeCloseTo(CITY_GEOMETRY.outerWall - 1.5, 6);
  });
});

describe('薄墙防穿模（首帧位移大于墙半厚时不许跨到另一侧）', () => {
  /** 室内墙：0.4 米厚，半厚 0.25（与 interior.ts 的 WALL_T 同口径） */
  const thinWall = [box(5, 0, 0.25, 4)];

  /** 按子步走一段：dx 为每帧位移，返回最终位置 */
  const walk = (perFrame: number, steps: number, pad: number) => {
    const pos = { x: 0, z: 0 };
    for (let i = 0; i < steps; i += 1) {
      const dx = perFrame;
      const sub = Math.min(24, Math.max(1, Math.ceil(Math.abs(dx) / 0.1)));
      for (let k = 0; k < sub; k += 1) {
        pos.x += dx / sub;
        collide(thinWall, pos, 0, pad);
      }
    }
    return pos;
  };

  it('疾行掉帧（单帧 0.8 米）也不会穿过去', () => {
    const pos = walk(0.8, 20, 0);
    // 停在墙的西面（4.75），没有跨过中心线 5
    expect(pos.x).toBeCloseTo(4.75, 2);
  });

  it('不带子步时确实会穿到另一侧（证明子步不是摆设）', () => {
    const pos = { x: 0, z: 0 };
    for (let i = 0; i < 20; i += 1) {
      pos.x += 0.8;
      collide(thinWall, pos, 0, 0);
    }
    expect(pos.x).toBeGreaterThan(5);
  });

  it('带半身宽时停在墙面之前，不埋在墙里', () => {
    const pos = walk(0.1, 120, 0.34);
    // 墙西面在 4.75，半身宽 0.34 → 中心最远 4.41
    expect(pos.x).toBeCloseTo(4.41, 2);
  });
});

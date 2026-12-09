/**
 * 城外农庄的落位与尺寸（第一个游戏类的世界锚点）。
 *
 * <p>全部坐标是城池世界坐标（1 单位 ≈ 1 米，+z 向南）。农庄放在南薰門外、
 * 过桥后的平原台地：北起桥头 130.5 米，南到 167 米，东西各 30 米。
 * 行走域比围栏收进 1 米，避免贴着栏柱卡进地形；菜畦、农舍、水井与
 * 场景（farm.ts）、玩法（farm-plots.ts）共用这一份数字，改布局只改这里。</p>
 */

/** 农庄整体布局（世界坐标） */
export const FARM = {
  /** 图形中心（小地图与地形压平用） */
  center: { x: 0, z: 149 },
  /** 地形压平半径（米）：覆盖围栏并留 3 米过渡带 */
  terrace: { halfX: 30, halfZ: 18 },
  /** 围栏四边（米） */
  fence: { minX: -30, maxX: 30, minZ: 131, maxZ: 167 },
  /** 可行走域（围栏内收 1 米） */
  walkable: { minX: -29, maxX: 29, minZ: 131.5, maxZ: 166.5 },
  /** 院门：开在南侧围栏中间 */
  gate: { halfWidth: 3, z: 131 },
  /** 农舍（只做外观，本轮不进入） */
  house: { x: -22, z: 157, w: 8, d: 6 },
  /** 水井 */
  well: { x: 0, z: 152, radius: 1.2 },
  /** 院门内侧的农事册木牌：按 E 查看粮仓与农事册 */
  board: { x: 4.8, z: 132.6, radius: 2.4 },
  /** 院门旁的稻草人 */
  scarecrow: { x: 12, z: 150 },
  /** 东侧鸡舍（氛围件） */
  coop: { x: 16, z: 162 },
  /** 菜畦交互半径（米） */
  interactRadius: 2.2,
  /** 菜畦阵列：8 列 × 4 行 = 32 块 */
  plot: { cols: 8, rows: 4, w: 3, d: 2.2, gapX: 1, gapZ: 1 },
} as const;

/** 一块菜畦的世界落点 */
export interface FarmPlotPoint {
  index: number;
  x: number;
  z: number;
  w: number;
  d: number;
}

/** 32 块菜畦：居中铺在院门与农舍之间 */
export const FARM_PLOT_POSITIONS: readonly FarmPlotPoint[] = (() => {
  const { cols, rows, w, d, gapX, gapZ } = FARM.plot;
  const totalW = cols * w + (cols - 1) * gapX;
  const x0 = -totalW / 2 + w / 2;
  /** 第一排离院门 4 米，向南逐排展开 */
  const z0 = FARM.fence.minZ + 4 + d / 2;
  const out: FarmPlotPoint[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      out.push({
        index: row * cols + col,
        x: x0 + col * (w + gapX),
        z: z0 + row * (d + gapZ),
        w,
        d,
      });
    }
  }
  return out;
})();

/** 最近的菜畦下标；不在交互半径内返回 null */
export function nearestFarmPlot(
  x: number,
  z: number,
  radius: number = FARM.interactRadius,
): number | null {
  let best: number | null = null;
  let bestDist = radius;
  for (const plot of FARM_PLOT_POSITIONS) {
    const dist = Math.hypot(plot.x - x, plot.z - z);
    if (dist <= bestDist) {
      best = plot.index;
      bestDist = dist;
    }
  }
  return best;
}

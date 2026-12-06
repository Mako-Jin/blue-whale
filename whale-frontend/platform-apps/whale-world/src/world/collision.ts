/**
 * 城池碰撞（城墙按门洞分段 + 建筑台基推出）与相机避让。
 *
 * <p>这里的几何全部来自 {@link layout}，不再散落在主场景文件里。两种用法：</p>
 * <ul>
 *   <li>{@link collide} 把角色从墙体/台基里推出来（最小穿透方向）；</li>
 *   <li>{@link camBlocked} 判断相机落点是否落在建筑/墙体缓冲区内，供相机拉远避让。</li>
 * </ul>
 *
 * <p><b>城墙必须按门洞切段</b>：P0 时每面墙是整条碰撞体，门只是画上去的，
 * 玩家永远走不进内城与皇城，只能靠传送门——这种「画了但走不过去」的缺陷
 * 编译与启动都不报错，所以 e2e 必须有正向（能穿门）+ 负向（贴墙被挡）双向断言。</p>
 */

import {
  CITY_GEOMETRY,
  DISTRICTS,
  DISTRICT_WALL,
  DISTRICT_WING,
  HALL_COLLIDERS,
  PALACE_COLLIDERS,
  SCENERY_COLLIDERS,
  WALL_RINGS,
  type ColliderSpec,
} from './layout';

/** 碰撞盒（hx/hz 为半长；带 yaw 时为绕中心旋转的盒，否则轴对齐） */
export interface Blocker extends ColliderSpec {
  /** 语义标签，便于调试与后续按区域裁剪 */
  kind: 'wall' | 'hall' | 'palace' | 'district' | 'wing' | 'scenery' | 'tea';
  /** 绕 Y 轴旋转（弧度），缺省 0 表示轴对齐 */
  yaw?: number;
  /**
   * 生效高度区间（米，含端点）；缺省表示全高都挡。
   *
   * <p>可上楼建筑需要它：楼身只在地面层挡人，二层玩家可以跨过；露台栏杆
   * 只在二层生效，不会拦住一层茶座。推挤与相机避让共用同一套盒，所以这里
   * 只影响 {@link collide}（相机仍按全高避让，宁可多收镜也不穿墙）。</p>
   */
  yMin?: number;
  yMax?: number;
}

/** 相机避让缓冲（米）：进入该范围即视为遮挡 */
const CAM_PADDING = 2;

/**
 * 生成全部碰撞盒：三层城墙（按门洞切段） + 皇城建筑 + 十二坊 + 坊墙。
 */
export function createBlockers(): Blocker[] {
  const blockers: Blocker[] = [];

  for (const hall of HALL_COLLIDERS) {
    blockers.push({ ...hall, kind: 'hall' });
  }
  for (const palace of PALACE_COLLIDERS) {
    blockers.push({ ...palace, kind: 'palace' });
  }
  for (const scenery of SCENERY_COLLIDERS) {
    blockers.push({ ...scenery, kind: 'scenery' });
  }

  for (const ring of WALL_RINGS) {
    const seg = (ring.half - ring.gate) / 2;
    const off = ring.gate + seg;
    for (const side of [-1, 1]) {
      // 南北墙：沿 x 轴切开
      for (const sx of [-1, 1]) {
        blockers.push({ x: sx * off, z: side * ring.half, hx: seg, hz: ring.thick, kind: 'wall' });
      }
      // 东西墙：沿 z 轴切开
      for (const sz of [-1, 1]) {
        blockers.push({ x: side * ring.half, z: sz * off, hx: ring.thick, hz: seg, kind: 'wall' });
      }
    }
  }

  /* 坊墙：每坊四面墙，南面（朝圆心）按门洞切两段，不封死坊门。
   * 报点时先算局部坐标再旋回世界，语义与 city.ts 的渲染完全一致。 */
  const t = DISTRICT_WALL.thick;
  const gate = DISTRICT_WALL.gateHalf;
  for (const d of DISTRICTS) {
    const hw = d.halfW;
    const hd = d.halfD;
    const sideW = hw - gate;
    const cos = Math.cos(d.yaw);
    const sin = Math.sin(d.yaw);
    /** 局部 (lx, lz) → 世界坐标 */
    const toWorld = (lx: number, lz: number) => ({
      x: d.x + lx * cos - lz * sin,
      z: d.z + lx * sin + lz * cos,
    });

    // 北 / 西 / 东 三面整段
    const north = toWorld(0, -hd);
    blockers.push({ x: north.x, z: north.z, hx: hw, hz: t, kind: 'district', yaw: d.yaw });
    for (const sx of [-1, 1]) {
      const sidePos = toWorld(sx * hw, 0);
      blockers.push({ x: sidePos.x, z: sidePos.z, hx: t, hz: hd, kind: 'district', yaw: d.yaw });
    }
    // 南面两段
    for (const sx of [-1, 1]) {
      const segPos = toWorld(sx * (gate + sideW / 2), hd);
      blockers.push({
        x: segPos.x,
        z: segPos.z,
        hx: sideW / 2,
        hz: t,
        kind: 'district',
        yaw: d.yaw,
      });
    }

    // P2.3 厢房：正房两侧各一间，与 district-lane.ts 的几何同源
    for (const sx of [-1, 1]) {
      const wingPos = toWorld(sx * DISTRICT_WING.centerX, DISTRICT_WING.centerZ);
      blockers.push({
        x: wingPos.x,
        z: wingPos.z,
        hx: DISTRICT_WING.halfW,
        hz: DISTRICT_WING.halfD,
        kind: 'wing',
        yaw: d.yaw,
      });
    }
  }

  return blockers;
}

/** 玩家可活动的绝对边界（略小于外城墙，防止从门洞走出去后无限外扩） */
export const WORLD_BOUND = CITY_GEOMETRY.outerWall - 1.5;

/**
 * 把位置从所有碰撞盒里推出来。
 *
 * <p>多次迭代：推出后可能又落进相邻盒（例如门洞两侧墙段夹角），两轮即可收敛。</p>
 *
 * <p>带 {@code yaw} 的盒先转到盒的局部坐标系再判穿透与推出，最后转回世界。
 * 坊墙必须是旋转盒：12 坊按方位角斜着摆，用轴对齐包围盒近似会把相邻两坊
 * 的墙连成一片，坊门就被封死了。</p>
 *
 * @param blockers 碰撞盒
 * @param pos      待修正的位置（就地修改 x/z）
 * @param y        角色脚高（米）：带 {@link Blocker.yMin}/{@link Blocker.yMax} 的盒
 *                 只在该高度区间内生效，用于可上楼建筑的楼身与露台栏杆
 * @param pad      角色半身宽（米）：按"盒外扩 pad"来推挤，让人停在墙面之前而不是
 *                 停在墙中心线上。**不要给相机用**（相机是点，外扩会让它提前收镜）
 */
export function collide(blockers: Blocker[], pos: { x: number; z: number }, y = 0, pad = 0): void {
  for (let iter = 0; iter < 2; iter += 1) {
    let moved = false;
    for (const b of blockers) {
      if (b.yMin !== undefined && y < b.yMin) continue;
      if (b.yMax !== undefined && y > b.yMax) continue;
      const dx = pos.x - b.x;
      const dz = pos.z - b.z;

      // 世界偏移 → 盒局部坐标（逆旋转）
      const cos = b.yaw ? Math.cos(b.yaw) : 1;
      const sin = b.yaw ? Math.sin(b.yaw) : 0;
      const lx = dx * cos + dz * sin;
      const lz = -dx * sin + dz * cos;

      const hx = b.hx + pad;
      const hz = b.hz + pad;
      const px = Math.abs(lx) - hx;
      const pz = Math.abs(lz) - hz;
      if (px < 0 && pz < 0) {
        // 沿最小穿透方向推出（在局部坐标里推，再旋回世界）
        let nlx = lx;
        let nlz = lz;
        if (px > pz) {
          nlx = Math.sign(lx || 1) * hx;
        } else {
          nlz = Math.sign(lz || 1) * hz;
        }
        pos.x = b.x + nlx * cos - nlz * sin;
        pos.z = b.z + nlx * sin + nlz * cos;
        moved = true;
      }
    }
    if (!moved) {
      return;
    }
  }
}

/**
 * 2D 视线是否被墙体/建筑挡住。
 *
 * <p><b>为什么需要它：</b>屏风是 CSS3D 元素，永远画在 WebGL 画布之上，不做深度测试。
 * 屏风立在隔壁街上、隔着三道城墙，也照样整块糊在画面最上层——现场表现就是
 * "一块纸板浮在墙头"。距离剔除只能减少数量，解决不了"近处穿墙"。</p>
 *
 * <p>用碰撞盒做平面线段判断，比让遮挡层（{@code OCCLUDER_LAYER}）每帧重画整个
 * 场景便宜两个数量级：后者代价接近渲染翻倍，这里只是一次线段-矩形相交。</p>
 *
 * <p><b>只算盒内的一段</b>：起点或终点落在盒内（相机贴墙、屏风紧挨台基）不算遮挡，
 * 否则站在墙边时所有屏风都会被自己脚下的盒子判成"挡住"。</p>
 *
 * @param blockers 碰撞盒（与角色推挤、相机避让同源）
 * @param x0       视线起点（相机）
 * @param z0       视线起点
 * @param x1       视线终点（屏风中心）
 * @param z1       视线终点
 * @param pad      盒子外扩（米）：擦着墙角看也算挡住，避免边缘闪烁
 * @returns 中间被任一盒截断则 true
 */
export function segmentBlocked(
  blockers: Blocker[],
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  pad = 0.25,
): boolean {
  const dx = x1 - x0;
  const dz = z1 - z0;
  for (const b of blockers) {
    const cos = b.yaw ? Math.cos(b.yaw) : 1;
    const sin = b.yaw ? Math.sin(b.yaw) : 0;
    const ox = x0 - b.x;
    const oz = z0 - b.z;
    const lx0 = ox * cos + oz * sin;
    const lz0 = -ox * sin + oz * cos;
    const ldx = dx * cos + dz * sin;
    const ldz = -dx * sin + dz * cos;
    const hx = b.hx + pad;
    const hz = b.hz + pad;

    // slab 法：线段参数 t ∈ [0,1] 与轴对齐盒的重叠区间
    let t0 = 0;
    let t1 = 1;
    if (Math.abs(ldx) < 1e-6) {
      if (Math.abs(lx0) > hx) continue;
    } else {
      const a = (-hx - lx0) / ldx;
      const c = (hx - lx0) / ldx;
      t0 = Math.max(t0, Math.min(a, c));
      t1 = Math.min(t1, Math.max(a, c));
      if (t0 > t1) continue;
    }
    if (Math.abs(ldz) < 1e-6) {
      if (Math.abs(lz0) > hz) continue;
    } else {
      const a = (-hz - lz0) / ldz;
      const c = (hz - lz0) / ldz;
      t0 = Math.max(t0, Math.min(a, c));
      t1 = Math.min(t1, Math.max(a, c));
      if (t0 > t1) continue;
    }
    /* 只有"完全横在中间"的盒才算遮挡：t0≈0 说明起点就在盒里（相机贴墙），
       t1≈1 说明终点落在盒里（屏风紧贴台基/坊墙）。这两种都不该判成遮挡，
       否则站在墙边或屏风贴着墙时，屏风会被自己脚下的盒子永久藏掉。 */
    if (t0 > 0.02 && t1 < 0.98) {
      return true;
    }
  }
  return false;
}

/**
 * 相机落点是否被墙体或建筑挡住。
 *
 * <p>统一按盒的局部坐标系判断（带 yaw 的先逆旋），不能对坊墙用外接圆近似：
 * 坊的外接半径约 17m，而相邻坊中心距只有 39m，12 个圆首尾相接会沿环带
 * 连成一圈"隐形墙"，相机在内城环路上会被一路顶到贴脸。</p>
 *
 * @param blockers 碰撞盒
 * @param x        相机落点 x
 * @param z        相机落点 z
 * @param padding  外扩（米）。城里用 {@link CAM_PADDING}：贴墙 2 米内就收镜，
 *                 否则镜头会切进墙里看到墙背面。**室内要用小得多的值**——
 *                 厅只有 18×14 米，2 米缓冲会把可用的镜头距离压到 2 米以内，
 *                 相机永远贴在角色后脑勺上。
 * @returns 落入任一盒的缓冲范围返回 true
 */
export function camBlocked(
  blockers: Blocker[],
  x: number,
  z: number,
  padding = CAM_PADDING,
): boolean {
  for (const b of blockers) {
    const dx = x - b.x;
    const dz = z - b.z;
    const cos = b.yaw ? Math.cos(b.yaw) : 1;
    const sin = b.yaw ? Math.sin(b.yaw) : 0;
    const lx = dx * cos + dz * sin;
    const lz = -dx * sin + dz * cos;
    if (Math.abs(lx) < b.hx + padding && Math.abs(lz) < b.hz + padding) {
      return true;
    }
  }
  return false;
}

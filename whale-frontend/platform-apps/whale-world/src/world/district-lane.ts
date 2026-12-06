/**
 * 坊内街巷与厢房（P2.1 / P2.3）。
 *
 * <p>改造前十二坊门内只有一条甬路和两棵小树，正房两侧是空地；玩家穿门后
 * 仍读不出「这是一座宅邸」。这里在正房两侧补两间厢房，并夹出两条支巷，
 * 与门内主甬路、后院横巷连成「坊门 → 主巷 → 支巷 → 宅门」的动线。</p>
 *
 * <p>尺寸来自 {@link DISTRICT_WING}：正房台基半宽 8.55 米，厢房内缘 10.4 米，
 * 中间留 1.85 米支巷；厢房外缘 12.6 米、檐口 12.7 米，都压在坊墙内皮以内。
 * 全部是静态几何，随坊组合批，不新增独立 draw call 档位。</p>
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface DistrictLaneMaterials {
  /** 巷道石板 */
  stone: THREE.Material;
  /** 错缝石板、厢房墙身 */
  stoneDark: THREE.Material;
  /** 门窗木作 */
  wood: THREE.Material;
  /** 厢房屋面 */
  roof: THREE.Material;
}

export interface DistrictLaneOptions {
  /** 低画质档跳过门窗与门阶，只留巷道与厢房体块 */
  detail?: boolean;
}

/** 正房台基半宽（w=9、d=7、scale=0.95 时 (9+9)/2×0.95） */
const HALL_BASE_HALF_W = 8.55;
/** 厢房中心与半宽（与 layout 的 DISTRICT_WING 同源，此处只画几何） */
const WING_X = 11.5;
const WING_HALF_W = 1.1;
const WING_HALF_D = 2.7;
const WING_Z = -0.3;

function boxG(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g.toNonIndexed();
}

/**
 * 建造坊内支巷与两侧厢房。
 *
 * @param mats 与坊组共享的材质
 * @param spec 坊的半宽 / 半深（局部坐标）
 * @returns 已按材质合批的装饰组
 */
export function createDistrictLanes(
  mats: DistrictLaneMaterials,
  spec: { halfW: number; halfD: number },
  options: DistrictLaneOptions = {},
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'district-lanes';
  const detail = options.detail !== false;
  const HD = spec.halfD;
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const put = (mat: THREE.Material, geo: THREE.BufferGeometry) => {
    const list = buckets.get(mat);
    if (list) list.push(geo);
    else buckets.set(mat, [geo]);
  };

  const tile = 0.9;

  /* ---------------------------------------------------------------- 主巷→支巷连接 */
  /* 门内主甬路只铺到 ±3.7 米，支巷在 ±9.5 米：中间补一段横铺石板，
     玩家穿门后向右一拐就能看见支巷，而不是踩在空地上。 */
  const connectZ = HD - 1.0; // 10.0
  const connectHalf = HALL_BASE_HALF_W + 0.1; // 8.65
  const connectTiles = Math.ceil((connectHalf * 2 - 7.4) / tile);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < connectTiles; i += 1) {
      const x = 3.7 + tile / 2 + i * tile;
      if (x > connectHalf) break;
      put(
        i % 2 === 0 ? mats.stone : mats.stoneDark,
        boxG(tile - 0.06, 0.06, 0.8, sx * x, 0.03, connectZ),
      );
    }
  }

  /* ---------------------------------------------------------------- 两侧支巷 */
  const laneW = 1.85;
  const laneX = (HALL_BASE_HALF_W + (WING_X - WING_HALF_W)) / 2; // 9.475
  const laneZ0 = HD - 0.6; // 10.4，贴坊门内皮
  const laneZ1 = -HD + 1.8; // -9.2，与后院横巷相接
  const tiles = Math.ceil((laneZ0 - laneZ1) / tile);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < tiles; i += 1) {
      const z = laneZ0 - tile / 2 - i * tile;
      if (z < laneZ1) break;
      put(
        i % 2 === 0 ? mats.stone : mats.stoneDark,
        boxG(laneW, 0.06, tile - 0.06, sx * laneX, 0.03, z),
      );
    }
  }

  /* ---------------------------------------------------------------- 后院横巷 */
  const backZ = laneZ1 + 0.45;
  const backHalf = WING_X + WING_HALF_W; // 12.6，接到厢房外缘
  const backTiles = Math.ceil((backHalf * 2) / tile);
  for (let i = 0; i < backTiles; i += 1) {
    const x = -backHalf + tile / 2 + i * tile;
    if (x > backHalf) break;
    put(
      i % 2 === 0 ? mats.stoneDark : mats.stone,
      boxG(tile - 0.06, 0.05, 1.2, x, 0.025, backZ),
    );
  }

  /* ---------------------------------------------------------------- 两侧厢房 */
  for (const sx of [-1, 1]) {
    const x = sx * WING_X;
    const baseD = WING_HALF_D * 2 + 0.4;
    put(mats.stone, boxG(WING_HALF_W * 2 + 0.2, 0.3, baseD, x, 0.15, WING_Z));
    put(mats.stoneDark, boxG(WING_HALF_W * 2, 2.4, WING_HALF_D * 2, x, 1.5, WING_Z));
    put(mats.roof, boxG(WING_HALF_W * 2 + 0.2, 0.24, WING_HALF_D * 2 + 0.5, x, 2.82, WING_Z));
    put(mats.roof, boxG(0.3, 0.16, WING_HALF_D * 2 - 0.4, x, 2.95, WING_Z));

    if (detail) {
      // 门朝支巷（内侧），门前一级石阶
      const innerX = sx * (WING_X - WING_HALF_W);
      put(mats.wood, boxG(0.06, 1.8, 0.9, innerX, 1.2, 0.2));
      put(mats.stone, boxG(0.5, 0.18, 1.1, innerX - sx * 0.25, 0.09, 0.2));
      for (const z of [-1.6, 1.6]) {
        put(mats.wood, boxG(0.05, 0.8, 0.7, innerX - sx * 0.01, 1.55, z));
      }
    }
  }

  for (const [mat, list] of buckets) {
    if (list.length === 0) continue;
    const geo = list.length === 1 ? list[0] : mergeGeometries(list, false);
    if (!geo) continue;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = 'district-lane-part';
    group.add(mesh);
  }
  return group;
}

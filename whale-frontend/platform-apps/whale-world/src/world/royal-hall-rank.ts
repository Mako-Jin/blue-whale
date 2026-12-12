/**
 * 皇城八中枢殿的外立面分级（P1.5）。
 *
 * <p>八座配殿共用 `side-hall.glb`，从广场一眼望去是「两列一模一样的房子」，
 * 分不出主次。资产层面不该为八座殿各出一套高模（体积与首屏都不允许），
 * 正确的做法是<b>模板 + 等级变体</b>：保留同一座殿身，只在台基、开间与屋顶
 * 上补三组等级件，让远景观感先分出上下位。</p>
 *
 * <p><b>等级怎么定：</b>靠近数枢殿与后寝的北四殿（z &lt; 0）为上位，靠近皇城
 * 正门的南四殿为下位。空间上的「近君者贵」比按业务硬排更稳定，也不需要在
 * 布局里再加一个等级字段。等级件全部是纯装饰、不进碰撞，按材质合批后常驻
 * 约 5 个 draw call。</p>
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HallSpec } from './layout';

/** 等级：北四殿为上位，南四殿为下位 */
export type RoyalHallRank = 'upper' | 'lower';

/** 判定一座配殿的等级：北半部靠近主殿，为上位 */
export function royalHallRank(hall: Pick<HallSpec, 'z'>): RoyalHallRank {
  return hall.z < 0 ? 'upper' : 'lower';
}

export interface RoyalHallRankMaterials {
  stone: THREE.Material;
  red: THREE.Material;
  redDark: THREE.Material;
  gold: THREE.Material;
  /** 配殿绿琉璃瓦：腰檐与殿身同色，避免黄瓦绿殿的冲突 */
  roof: THREE.Material;
}

export interface RoyalHallRankOptions {
  /** 低画质档跳过廊柱与金饰，只保留月台与腰檐大形 */
  detail?: boolean;
}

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

function cylG(
  rTop: number,
  rBottom: number,
  h: number,
  seg: number,
  x: number,
  y: number,
  z: number,
): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rTop, rBottom, h, seg);
  g.translate(x, y, z);
  return g.toNonIndexed();
}

/**
 * 给上位配殿补等级件（下位殿原样保留，主次才有对比）。
 *
 * @param halls 皇城八中枢配殿（来自 layout 的 SIDE_HALLS）
 * @param mats 与城池共享的材质
 * @returns 已按材质合批的装饰组
 */
export function createRoyalHallRanks(
  halls: ReadonlyArray<HallSpec>,
  mats: RoyalHallRankMaterials,
  options: RoyalHallRankOptions = {},
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'royal-hall-ranks';
  const detail = options.detail !== false;
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const put = (mat: THREE.Material, geo: THREE.BufferGeometry) => {
    const list = buckets.get(mat);
    if (list) list.push(geo);
    else buckets.set(mat, [geo]);
  };

  for (const hall of halls) {
    if (royalHallRank(hall) !== 'upper') continue;

    const s = hall.scale;
    const baseH = 2.6 * s;
    const bodyH = 6.4 * s;
    const gw = hall.w * s;
    const gd = hall.d * s;
    // 殿身与台基前方：与 palace.ts 的 (d+9)/2 同口径
    const baseFront = ((hall.d + 9) / 2) * s;
    const local = new THREE.Matrix4().makeRotationY(hall.yaw).setPosition(hall.x, 0, hall.z);
    const putLocal = (mat: THREE.Material, geo: THREE.BufferGeometry) => {
      geo.applyMatrix4(local);
      put(mat, geo);
    };

    /* ---- 台基加高：殿身底部围一圈石须弥座，远看台基比下位殿高半档 ---- */
    const collarH = 0.42 * s;
    putLocal(mats.stone, boxG(gw + 1.8 * s, collarH, gd + 1.8 * s, 0, baseH + collarH / 2, 0));

    /* ---- 月台：殿前三米石台 + 三级踏跺，把入口抬出一层 ---- */
    const platH = 0.5 * s;
    const platD = 2.2 * s;
    const platW = gw * 0.94;
    const platZ = baseFront + platD / 2 - 0.12 * s;
    putLocal(mats.stone, boxG(platW, platH, platD, 0, platH / 2, platZ));
    const steps = 3;
    const rise = platH / steps;
    const tread = 0.3 * s;
    for (let i = 0; i < steps; i += 1) {
      putLocal(
        mats.stone,
        boxG(
          platW * 0.8 - i * tread * 0.9,
          rise,
          tread * 0.9,
          0,
          rise / 2 + i * rise,
          platZ + platD / 2 + (steps - 1 - i) * tread,
        ),
      );
    }

    /* ---- 开间：前廊五柱 + 额枋，上位殿从三间变五间 ---- */
    if (detail) {
      const colH = 3.2 * s;
      const colZ = platZ + 0.15 * s;
      for (let i = 0; i < 5; i += 1) {
        const x = (i / 4 - 0.5) * gw * 0.82;
        putLocal(mats.red, cylG(0.2 * s, 0.24 * s, colH, 10, x, platH + colH / 2, colZ));
        putLocal(mats.stone, cylG(0.3 * s, 0.32 * s, 0.16 * s, 10, x, platH + 0.08 * s, colZ));
        putLocal(
          mats.gold,
          cylG(0.26 * s, 0.22 * s, 0.12 * s, 10, x, platH + colH + 0.06 * s, colZ),
        );
      }
      const lintelY = platH + colH + 0.2 * s;
      putLocal(mats.redDark, boxG(gw * 0.9, 0.28 * s, 0.3 * s, 0, lintelY, colZ));
      putLocal(mats.gold, boxG(gw * 0.92, 0.08 * s, 0.12 * s, 0, lintelY + 0.17 * s, colZ));
    }

    /* ---- 屋顶：腰檐一圈，上位殿在檐下多一道重檐，远看屋顶更厚 ---- */
    const eaveH = 0.7 * s;
    const eaveY = baseH + bodyH * 0.58;
    const eaveHalfW = (gw + 6 * s) / 2;
    const eaveHalfD = (gd + 6 * s) / 2;
    const eave = new THREE.CylinderGeometry(0.55, 1, eaveH, 4, 1, true);
    eave.rotateY(Math.PI / 4);
    eave.scale(eaveHalfW / Math.SQRT1_2, 1, eaveHalfD / Math.SQRT1_2);
    eave.translate(0, eaveY + eaveH / 2, 0);
    putLocal(mats.roof, eave.toNonIndexed());

    if (detail) {
      // 四角起翘金饰：让腰檐在远景里有一圈亮边
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          putLocal(
            mats.gold,
            boxG(
              0.24 * s,
              0.24 * s,
              0.24 * s,
              sx * (eaveHalfW - 0.12 * s),
              eaveY + eaveH * 0.42,
              sz * (eaveHalfD - 0.12 * s),
            ),
          );
        }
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
    mesh.name = 'royal-hall-rank-part';
    group.add(mesh);
  }
  return group;
}

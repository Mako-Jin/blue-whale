/**
 * 殿外庭院（P1.8）：门洞外的实际院落，而不是只有一张幕布。
 *
 * <p>改造前门外是一块 Canvas 幕：能看出「哪个区」，但门与院子没有空间关系——
 * 站在门内看出去，对面没有廊庑、没有院子，视线直接贴在画上。这里在门外补
 * 一进小院：铺地、对面廊庑（台基 + 红柱 + 檐口）、两侧连廊与三扇门板，
 * 让「门朝院子、能看见对面廊庑」这条验收成为真实几何。</p>
 *
 * <p>纯几何、不依赖 DOM：材质由 {@code interior.ts} 注入，并按分区换色
 * （皇城红墙黄瓦 / 内城灰墙灰瓦 / 外城木构店招）。合批后约 4 个 draw call，
 * 只在进殿时可见，对城池常驻开销为零。</p>
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface InteriorCourtMaterials {
  /** 庭院铺地与台明 */
  stone: THREE.Material;
  /** 院墙 */
  wall: THREE.Material;
  /** 檐口 / 瓦面 */
  roof: THREE.Material;
  /** 廊柱与门板 */
  wood: THREE.Material;
}

export interface InteriorCourtOptions {
  /** 门洞所在的局部 z（厅堂南墙） */
  doorZ: number;
  /** 低画质档跳过柱子与门板，只留院墙、檐口与铺地 */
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
 * 建造门洞外的庭院。
 *
 * @param mats 由室内注入的共享材质
 * @param options 门洞位置与画质档
 * @returns 按材质合批的庭院组
 */
export function createInteriorCourt(
  mats: InteriorCourtMaterials,
  options: InteriorCourtOptions,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'bww-interior-court';
  const doorZ = options.doorZ;
  const detail = options.detail !== false;
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const put = (mat: THREE.Material, geo: THREE.BufferGeometry) => {
    const list = buckets.get(mat);
    if (list) list.push(geo);
    else buckets.set(mat, [geo]);
  };

  /* ---------------------------------------------------------------- 铺地 */
  /* 从门槛一直铺到对面廊庑脚下；顶面与厅内地面同高（局部 y=0）。 */
  const pavingDepth = 19;
  put(mats.stone, boxG(34, 0.2, pavingDepth, 0, -0.1, doorZ + pavingDepth / 2));

  /* ---------------------------------------------------------------- 对面廊庑 */
  const hallZ = doorZ + 13;
  const hallW = 30;
  put(mats.stone, boxG(hallW, 0.5, 3.2, 0, 0.25, hallZ));
  put(mats.wall, boxG(hallW - 2, 3.2, 2.4, 0, 2.1, hallZ));
  // 檐口：压住墙顶并向两侧挑出
  put(mats.roof, boxG(hallW + 1, 0.34, 4.2, 0, 3.87, hallZ));
  put(mats.roof, boxG(hallW + 0.2, 0.24, 0.7, 0, 4.16, hallZ));

  if (detail) {
    // 廊柱：面向庭院的 7 根
    for (let i = 0; i < 7; i += 1) {
      const x = (i / 6 - 0.5) * (hallW - 4);
      put(mats.wood, cylG(0.2, 0.24, 3.4, 10, x, 2.2, hallZ - 1.4));
    }
    // 三扇门板：给对面廊庑一个可读的尺度
    for (const x of [-3.4, 0, 3.4]) {
      put(mats.wood, boxG(1.7, 2.6, 0.12, x, 1.8, hallZ - 1.18));
    }
  }

  /* ---------------------------------------------------------------- 两侧连廊 */
  /* 只做到对面廊庑为止：再长会顶到幕布，且玩家从门内也看不全。 */
  const sideW = 2.4;
  const sideD = hallZ - doorZ + 1;
  const sideZ = doorZ + sideD / 2;
  for (const sx of [-1, 1]) {
    const x = sx * 16;
    put(mats.stone, boxG(sideW + 0.6, 0.4, sideD, x, 0.2, sideZ));
    put(mats.wall, boxG(sideW, 2.9, sideD, x, 1.85, sideZ));
    put(mats.roof, boxG(sideW + 1, 0.28, sideD + 0.8, x, 3.44, sideZ));
    if (detail) {
      for (let z = doorZ + 3; z < hallZ - 1; z += 2.6) {
        put(mats.wood, cylG(0.16, 0.2, 3.1, 8, x - sx * 1.5, 1.95, z));
      }
    }
  }

  /* ---------------------------------------------------------------- 合批写场景 */
  for (const [mat, list] of buckets) {
    if (list.length === 0) continue;
    const geo = list.length === 1 ? list[0] : mergeGeometries(list, false);
    if (!geo) continue;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.name = 'bww-interior-court-part';
    group.add(mesh);
  }
  return group;
}

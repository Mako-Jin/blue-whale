/**
 * 坊内前庭：穿过坊门之后，把「一脚踩到殿前台基」补成一小段院子。
 *
 * <p>此前十二坊进门就是光地：坊门、门阶都在外面，门内只有一座台基。
 * 这里在门内铺一段石板甬路、两侧加石槽与一棵小树，让玩家穿门时先看到
 * 甬路与树影，再抬头看到殿身。全部为低矮静态件（最高的树冠 2.6 米），
 * 不参与碰撞，随坊组一起合批。</p>
 *
 * <p>坐标与坊墙、坊门一致：局部原点在坊中心，+z 朝圆心（坊门方向）。</p>
 */

import * as THREE from 'three';

export interface DistrictCourtMaterials {
  /** 甬路石板 */
  stone: THREE.Material;
  /** 错缝石板、石槽、盆土 */
  stoneDark: THREE.Material;
  /** 树干 */
  wood: THREE.Material;
  /** 树冠 */
  leaf: THREE.Material;
}

export interface DistrictCourtSpec {
  halfW: number;
  halfD: number;
  gateHalf: number;
}

export function createDistrictCourt(
  mats: DistrictCourtMaterials,
  spec: DistrictCourtSpec,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'district-court';
  const { halfD: HD, gateHalf } = spec;

  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    castShadow = true,
  ): void => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  /* ---------------------------------------------------------------- 门内甬路 */
  const roadW = Math.min(gateHalf * 2 - 1.6, 7.4);
  const tileD = 0.9;
  for (let i = 0; i < 3; i += 1) {
    add(
      new THREE.BoxGeometry(roadW, 0.06, tileD - 0.06),
      i % 2 === 0 ? mats.stone : mats.stoneDark,
      0,
      0.03,
      HD - 0.45 - i * tileD,
      false,
    );
  }

  /* ---------------------------------------------------------------- 甬路牙石 */
  for (const side of [-1, 1]) {
    add(
      new THREE.BoxGeometry(0.14, 0.05, tileD * 3 - 0.3),
      mats.stoneDark,
      side * (roadW / 2 + 0.07),
      0.025,
      HD - 0.55 - tileD,
      false,
    );
  }

  /* ---------------------------------------------------------------- 两侧石槽小树 */
  for (const side of [-1, 1]) {
    const x = side * 5.6;
    const z = HD - 1.7;

    // 石槽 + 盆土
    add(new THREE.BoxGeometry(1.5, 0.34, 0.8), mats.stone, x, 0.17, z);
    add(new THREE.BoxGeometry(1.3, 0.06, 0.6), mats.stoneDark, x, 0.37, z, false);

    // 树干与两层树冠
    add(new THREE.CylinderGeometry(0.1, 0.14, 1.3, 6), mats.wood, x, 1.0, z);
    add(new THREE.IcosahedronGeometry(0.75, 0), mats.leaf, x, 1.92, z);
    add(new THREE.IcosahedronGeometry(0.5, 0), mats.leaf, x + 0.24, 2.36, z - 0.1);
  }

  return group;
}

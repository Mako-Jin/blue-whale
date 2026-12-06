/**
 * 坊市氛围件（P2.5）：把坊门内的空地补成一条能逛的小街。
 *
 * <p>P2.1/P2.3 之后坊内已经有了主巷、支巷与厢房，但主巷两侧仍是大片空地，
 * 穿门后读不出「这里在做买卖」。这里在正房前的院子里补一座牌坊、一对摊棚、
 * 两面幌子、一对灯笼与一根拴马桩：玩家从坊门进来，先看牌坊，再看见两侧摊棚，
 * 顺巷绕到后院。十二坊共用同一套实现，用 `variant` 错开摊货与幌子样式。</p>
 *
 * <p>全部为静态几何，随坊组一起由 `batchStaticContainer` 按材质合批；摊棚与
 * 牌坊都退出主甬路，不占用中间的人行线，也不放进支巷（支巷留给 P2.3 厢房
 * 与 P2.7 东厢入口）。</p>
 *
 * <p>坐标约定与坊墙一致：局部原点在坊中心，+z 朝圆心（坊门方向）。</p>
 */

import * as THREE from 'three';

export interface DistrictMarketMaterials {
  /** 柱础、石作 */
  stone: THREE.Material;
  /** 压石、箩筐 */
  stoneDark: THREE.Material;
  /** 棚柱、柜台、灯笼杆 */
  wood: THREE.Material;
  /** 牌坊瓦顶、匾框 */
  woodDark: THREE.Material;
  /** 牌坊立柱、幌子 */
  red: THREE.Material;
  /** 匾额、檐口描金 */
  gold: THREE.Material;
  /** 灯笼自发光 */
  lamp: THREE.Material;
}

export interface DistrictMarketSpec {
  halfW: number;
  halfD: number;
  gateHalf: number;
  /** 坊序号（0–11），用于错开摊货与幌子，让十二坊不至于一模一样 */
  variant?: number;
}

/** 牌坊所在 z：门内甬路与正房之间的空档 */
const PAIFANG_Z = 7.0;
/** 摊棚中心：紧贴主甬路（半宽 3.7）外侧，避开 P1.3 前庭的 ±5.6 石槽小树 */
const STALL_X = 6.4;
const STALL_Z = 6.6;

export function createDistrictMarket(
  mats: DistrictMarketMaterials,
  spec: DistrictMarketSpec,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'district-market';
  const variant = Math.abs(spec.variant ?? 0) % 3;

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

  /* ---------------------------------------------------------------- 牌坊 */
  /* 单间一间：两柱、额枋、瓦顶、匾额与两盏灯笼。柱距按坊门略收，player 从门内
     抬头先看到牌坊，再看到后面的正房。 */
  const postX = Math.min(4.0, spec.gateHalf - 0.4);
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(0.62, 0.28, 0.62), mats.stone, sx * postX, 0.14, PAIFANG_Z);
    add(new THREE.BoxGeometry(0.42, 5.0, 0.42), mats.red, sx * postX, 2.64, PAIFANG_Z);
  }
  // 额枋 + 描金压线
  add(new THREE.BoxGeometry(postX * 2 + 1.0, 0.42, 0.5), mats.red, 0, 4.44, PAIFANG_Z);
  add(new THREE.BoxGeometry(postX * 2 + 1.2, 0.12, 0.56), mats.gold, 0, 4.71, PAIFANG_Z, false);
  // 瓦顶：两层叠落，深色压住红色，远看有重檐感
  add(new THREE.BoxGeometry(postX * 2 + 2.0, 0.24, 1.5), mats.woodDark, 0, 4.92, PAIFANG_Z);
  add(new THREE.BoxGeometry(postX * 2 + 1.2, 0.18, 0.95), mats.woodDark, 0, 5.1, PAIFANG_Z);
  // 匾额：木框 + 金面，朝坊门
  add(new THREE.BoxGeometry(2.7, 1.05, 0.08), mats.woodDark, 0, 3.92, PAIFANG_Z + 0.02, false);
  add(new THREE.BoxGeometry(2.4, 0.78, 0.1), mats.gold, 0, 3.92, PAIFANG_Z + 0.08, false);
  // 牌坊灯笼：挂在额枋下，与坊门灯笼同形但小一号
  for (const sx of [-1, 1]) {
    add(
      new THREE.CylinderGeometry(0.02, 0.02, 0.36, 5),
      mats.wood,
      sx * 2.8,
      4.15,
      PAIFANG_Z,
      false,
    );
    add(
      new THREE.CylinderGeometry(0.26, 0.26, 0.44, 10),
      mats.lamp,
      sx * 2.8,
      3.75,
      PAIFANG_Z,
      false,
    );
    add(
      new THREE.CylinderGeometry(0.16, 0.16, 0.08, 10),
      mats.gold,
      sx * 2.8,
      3.99,
      PAIFANG_Z,
      false,
    );
    add(
      new THREE.CylinderGeometry(0.16, 0.16, 0.08, 10),
      mats.gold,
      sx * 2.8,
      3.51,
      PAIFANG_Z,
      false,
    );
    add(new THREE.CylinderGeometry(0.03, 0.045, 0.3, 6), mats.red, sx * 2.8, 3.3, PAIFANG_Z, false);
  }

  /* ---------------------------------------------------------------- 两侧摊棚 */
  for (const side of [-1, 1]) {
    buildStall(mats, add, side * STALL_X, STALL_Z, side, variant + (side > 0 ? 1 : 0));
  }

  /* ---------------------------------------------------------------- 拴马桩 */
  /* 两座摊棚外侧各一根，与坊门外那根形成呼应；不进支巷带（|x|≥8.56）。 */
  for (const sx of [-1, 1]) {
    const x = sx * 8.2;
    const z = 4.9;
    add(new THREE.BoxGeometry(0.62, 0.24, 0.62), mats.stoneDark, x, 0.12, z);
    add(new THREE.BoxGeometry(0.26, 1.15, 0.26), mats.stone, x, 0.8, z);
    add(new THREE.SphereGeometry(0.2, 8, 6), mats.stone, x, 1.46, z);
  }

  return group;
}

/** 一只摊棚：柜台、四柱布棚、三样货、两只筐、一盏灯、一面幌子。 */
function buildStall(
  mats: DistrictMarketMaterials,
  add: (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    castShadow?: boolean,
  ) => void,
  cx: number,
  cz: number,
  side: number,
  variant: number,
): void {
  // 柜台与台面红布
  add(new THREE.BoxGeometry(2.4, 0.85, 0.9), mats.wood, cx, 0.425, cz + 0.25);
  add(new THREE.BoxGeometry(2.55, 0.1, 1.05), mats.red, cx, 0.9, cz + 0.25, false);

  // 四根棚柱
  for (const sx of [-1, 1]) {
    for (const dz of [0.75, -0.45]) {
      add(new THREE.BoxGeometry(0.1, 2.3, 0.1), mats.wood, cx + sx * 1.15, 1.15, cz + dz);
    }
  }
  // 布棚与檐口
  add(new THREE.BoxGeometry(2.7, 0.14, 1.8), mats.red, cx, 2.34, cz + 0.1, false);
  add(new THREE.BoxGeometry(2.7, 0.3, 0.04), mats.red, cx, 2.14, cz + 1.0, false);
  add(new THREE.BoxGeometry(2.7, 0.06, 0.06), mats.gold, cx, 2.3, cz + 1.0, false);

  // 三样货：高度随 variant 轮换，颜色红金相间
  for (let i = 0; i < 3; i += 1) {
    const gx = cx - 0.72 + i * 0.72;
    const mat = (i + variant) % 2 === 0 ? mats.gold : mats.red;
    add(
      new THREE.BoxGeometry(0.36, 0.2 + ((i + variant) % 3) * 0.06, 0.36),
      mat,
      gx,
      1.04,
      cz + 0.25,
      false,
    );
  }
  // 两只箩筐
  for (const sx of [-1, 1]) {
    add(
      new THREE.CylinderGeometry(0.25, 0.29, 0.4, 10),
      mats.stoneDark,
      cx + sx * 1.48,
      0.2,
      cz + 0.4,
    );
  }

  // 幌子：挂在朝街一侧的棚柱外，红布或木牌随 variant 轮换
  const bannerX = cx + side * 1.42;
  add(new THREE.CylinderGeometry(0.04, 0.05, 2.5, 6), mats.wood, bannerX, 1.25, cz + 0.85);
  if (variant % 2 === 0) {
    add(new THREE.BoxGeometry(0.62, 0.95, 0.03), mats.red, bannerX, 1.95, cz + 1.08, false);
  } else {
    add(new THREE.BoxGeometry(0.7, 0.52, 0.06), mats.gold, bannerX, 2.0, cz + 1.08, false);
  }

  // 棚灯：比棚顶略高，天黑后与坊门灯连成一条光带
  add(new THREE.CylinderGeometry(0.04, 0.05, 2.9, 6), mats.wood, cx - side * 1.45, 1.45, cz - 0.35);
  add(
    new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10),
    mats.lamp,
    cx - side * 1.45,
    2.84,
    cz - 0.35,
    false,
  );
  add(
    new THREE.CylinderGeometry(0.12, 0.12, 0.07, 10),
    mats.gold,
    cx - side * 1.45,
    3.01,
    cz - 0.35,
    false,
  );
}

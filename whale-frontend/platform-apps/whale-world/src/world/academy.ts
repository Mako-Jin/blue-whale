/**
 * 学园（P3.7）：智囊院与文库之间的露天讲席、书库与阅读案。
 *
 * <p>智囊院（-81.41, 47）与文库（-47, 81.41）分守外城学园区两端，中间 48 米
 * 的空档只有草地。这里在环路外侧（r≈98）补一处学园前庭：铺地、三级讲台与
 * 讲席、后排三块屏板、九只蒲团、靠墙一排书格，以及前缘一张摊开典籍的阅读案。
 * 玩家从环路侧走来，先见讲席，再走到阅读案前按 E 翻阅《蓝鲸城志》。</p>
 *
 * <p>坐标约定与 {@code outer-decor.ts} 一致：局部原点在学园中心，+z 朝城心；
 * 本组按位姿整体摆放，全部为静态几何，随外城装饰组合批。阅读点在阅读案前
 * 4.6 米，避开环路（r≈76）与两座殿的地块。</p>
 */

import * as THREE from 'three';

export interface AcademyMaterials {
  /** 铺地、碑身 */
  stone: THREE.Material;
  /** 压边、踏跺、案身 */
  stoneDark: THREE.Material;
  /** 讲台与书格框架 */
  wood: THREE.Material;
  /** 屏板、案面与蒲团压边 */
  woodDark: THREE.Material;
  /** 碑顶、书脊与讲台纹饰 */
  gold: THREE.Material;
}

export interface AcademyReadingSpot {
  x: number;
  z: number;
  radius: number;
}

export interface Academy {
  /** 讲席、书库、阅读案：交给外城装饰组合批 */
  statics: THREE.Group;
  /** 阅读案的交互点（世界坐标） */
  reading: AcademyReadingSpot;
}

/** 学园相对城心的位置与阅读点距离（米） */
export const ACADEMY_LAYOUT = {
  radius: 98,
  /** 135°：正好落在智囊院（150°）与文库（120°）之间 */
  angle: (3 * Math.PI) / 4,
  readingZ: 4.6,
  readingRadius: 3.2,
  halfW: 8,
  halfD: 4.5,
} as const;

/** 学园世界位姿：局部 +z 朝城心。 */
export function academyPose(): { x: number; z: number; yaw: number } {
  const { radius, angle } = ACADEMY_LAYOUT;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  return { x, z, yaw: Math.atan2(-x, -z) };
}

/** 阅读点世界坐标：学园中心沿正面法线前移 4.6 米。 */
export function academyReadingSpot(): AcademyReadingSpot {
  const pose = academyPose();
  const frontX = Math.sin(pose.yaw);
  const frontZ = Math.cos(pose.yaw);
  return {
    x: pose.x + frontX * ACADEMY_LAYOUT.readingZ,
    z: pose.z + frontZ * ACADEMY_LAYOUT.readingZ,
    radius: ACADEMY_LAYOUT.readingRadius,
  };
}

/**
 * 建一座学园前庭。
 *
 * @param mats 由城市注入的材质
 * @returns 静态组与阅读点
 */
export function createAcademy(mats: AcademyMaterials): Academy {
  const pose = academyPose();
  const statics = new THREE.Group();
  statics.name = 'academy';
  statics.position.set(pose.x, 0, pose.z);
  statics.rotation.y = pose.yaw;

  const box = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    castShadow = true,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    statics.add(mesh);
    return mesh;
  };

  /* ---------------------------------------------------------------- 铺地 */
  const { halfW, halfD } = ACADEMY_LAYOUT;
  box(halfW * 2, 0.03, halfD * 2, mats.stoneDark, 0, 0.015, 0, false);
  // 左右与后缘压边，前缘留给从环路走来的玩家
  for (const sx of [-1, 1]) {
    box(0.18, 0.06, halfD * 2, mats.stone, sx * (halfW - 0.09), 0.045, 0, false);
  }
  box(halfW * 2, 0.06, 0.18, mats.stone, 0, 0.045, -(halfD - 0.09), false);
  // 中轴一条浅色石带，把视线引向讲席
  box(1.6, 0.02, halfD * 2 - 1.2, mats.stone, 0, 0.04, 0.2, false);

  /* ---------------------------------------------------------------- 讲台与讲席 */
  const stageBack = -2.6;
  box(6, 0.35, 2.6, mats.wood, 0, 0.175, stageBack);
  for (let i = 0; i < 3; i += 1) {
    const h = (0.35 * (3 - i)) / 3;
    box(3, h, 0.3, mats.stoneDark, 0, h / 2, stageBack + 1.3 + 0.3 * (i + 0.5), false);
  }

  // 讲案：一张窄案，案前一块金饰
  box(1.2, 0.72, 0.66, mats.woodDark, 0, 0.35 + 0.36, stageBack - 0.3);
  box(1.3, 0.08, 0.74, mats.wood, 0, 0.35 + 0.76, stageBack - 0.3, false);
  box(0.44, 0.1, 0.03, mats.gold, 0, 0.35 + 0.52, stageBack + 0.06, false);

  // 讲席后三块屏板：中间高、两侧低，形成一处讲坛的背屏
  const panelH = [2.0, 2.4, 2.0];
  for (let i = 0; i < 3; i += 1) {
    const x = (i - 1) * 1.9;
    box(0.12, panelH[i], 1.5, mats.woodDark, x, 0.35 + panelH[i] / 2, stageBack - 1.35);
    box(0.18, 0.1, 1.6, mats.gold, x, 0.35 + panelH[i] + 0.05, stageBack - 1.35, false);
  }

  // 九只蒲团：三列三排，面朝讲席
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      box(0.72, 0.1, 0.56, mats.woodDark, (col - 1) * 1.5, 0.05, 0.15 + row * 1.0, false);
    }
  }

  /* ---------------------------------------------------------------- 书库 */
  /* 左侧靠边一排书格：两立柱、三层搁板，每层摆几册书（书脊用金色压边）。 */
  const rackX = -halfW + 1.4;
  const rackZ = 1.0;
  for (const dz of [-1.4, 1.4]) {
    box(0.18, 2.5, 0.18, mats.wood, rackX, 1.25, rackZ + dz);
  }
  for (let shelf = 0; shelf < 3; shelf += 1) {
    const y = 0.55 + shelf * 0.72;
    box(0.62, 0.1, 3.0, mats.wood, rackX, y, rackZ);
    for (let book = 0; book < 4; book += 1) {
      box(0.44, 0.44, 0.12, mats.gold, rackX, y + 0.27, rackZ - 1.1 + book * 0.72, false);
    }
  }

  /* ---------------------------------------------------------------- 石碑 */
  box(1.05, 0.28, 0.82, mats.stoneDark, 5.7, 0.14, -1.4);
  box(0.68, 2.1, 0.28, mats.stone, 5.7, 1.33, -1.4);
  box(0.78, 0.12, 0.36, mats.gold, 5.7, 2.44, -1.4, false);

  /* ---------------------------------------------------------------- 阅读案 */
  const deskZ = 3.2;
  box(2.1, 0.72, 1.0, mats.woodDark, 0, 0.36, deskZ);
  box(2.35, 0.08, 1.16, mats.wood, 0, 0.76, deskZ, false);
  // 摊开的典籍：两页微翘，中缝一道深色书脊
  for (const sx of [-1, 1]) {
    const pageMesh = box(0.86, 0.03, 0.66, mats.stone, sx * 0.44, 0.82, deskZ, false);
    pageMesh.rotation.z = sx * -0.06;
  }
  box(0.08, 0.05, 0.7, mats.woodDark, 0, 0.81, deskZ, false);
  // 案前一张矮凳，暗示这里可以坐下读
  box(0.92, 0.1, 0.42, mats.wood, 0, 0.42, deskZ + 1.0);
  for (const sx of [-1, 1]) {
    box(0.1, 0.42, 0.34, mats.woodDark, sx * 0.36, 0.21, deskZ + 1.0);
  }

  return { statics, reading: academyReadingSpot() };
}

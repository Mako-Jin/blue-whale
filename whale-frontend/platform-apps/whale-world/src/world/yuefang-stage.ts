/**
 * 乐坊戏台：把外城的「乐坊」从一座殿补成一个能围坐听曲的场子。
 *
 * <p>乐坊在 r≈94 的外城带、方位 60°，东侧（90° 正南御道一侧）还空着约 30 米。
 * 戏台落在 75°、r=92 的空地上：台面朝城心，观众席向内铺到环形路外缘，
 * 玩家从环路过来正好先看见看台、再看见台上的乐队位置。</p>
 *
 * <p>纯静态装饰：台基、台板、后墙、红柱、檐口匾额、瓦顶、一对灯笼与两面
 * 幡旗，外加三级看台。看台只有 0.2–0.5 米高，不进碰撞；真正的玩法
 * （坐下听曲、切换声景）留给 P3.9。</p>
 */

import * as THREE from 'three';

export interface StageMaterials {
  /** 台基 / 看台 */
  stone: THREE.Material;
  /** 压边与台面收口 */
  stoneDark: THREE.Material;
  /** 台板与棚柱 */
  wood: THREE.Material;
  /** 后墙、幡旗 */
  red: THREE.Material;
  /** 额枋、匾额、宝顶 */
  gold: THREE.Material;
  /** 瓦顶 */
  roof: THREE.Material;
  /** 灯笼 */
  lamp: THREE.Material;
}

/** 戏台在世界里的落位（供测试与后续玩法定位共用一个来源） */
export const YUEFANG_STAGE = (() => {
  const angle = (75 * Math.PI) / 180;
  const radius = 92;
  const x = radius * Math.cos(angle);
  const z = radius * Math.sin(angle);
  // 局部 +z 朝城心，与坊门、外城殿门的朝向约定一致
  const yaw = Math.atan2(-Math.cos(angle), -Math.sin(angle));
  return { x, z, yaw };
})();

export function createYuefangStage(mats: StageMaterials): THREE.Group {
  const root = new THREE.Group();
  root.name = 'yuefang-stage';
  root.position.set(YUEFANG_STAGE.x, 0, YUEFANG_STAGE.z);
  root.rotation.y = YUEFANG_STAGE.yaw;

  const mesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    cast = true,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };
  const box = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    cast = true,
  ): THREE.Mesh => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, cast);

  /* ---------------------------------------------------------------- 台基与台板 */
  box(13, 1.0, 7.6, mats.stone, 0, 0.5, 0);
  box(13.4, 0.22, 8.0, mats.stoneDark, 0, 0.11, 0);
  box(12.4, 0.12, 7.0, mats.wood, 0, 1.06, 0);

  /* ---------------------------------------------------------------- 后墙与红柱 */
  box(11.6, 3.8, 0.5, mats.red, 0, 2.9, -2.85);
  for (const x of [-5.4, 5.4]) {
    for (const z of [-2.6, 2.5]) {
      mesh(new THREE.CylinderGeometry(0.22, 0.26, 4.8, 10), mats.red, x, 3.5, z);
    }
  }
  // 前后额枋
  box(12.6, 0.45, 0.42, mats.gold, 0, 5.85, 2.5, false);
  box(12.6, 0.45, 0.42, mats.gold, 0, 5.85, -2.7, false);

  /* ---------------------------------------------------------------- 匾额与灯笼 */
  box(2.9, 1.0, 0.12, mats.gold, 0, 4.9, 2.66, false);
  box(2.5, 0.74, 0.14, mats.red, 0, 4.9, 2.72, false);
  for (const sx of [-1, 1]) {
    const x = sx * 4.3;
    mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 5), mats.wood, x, 5.3, 2.6, false);
    mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.4, 10), mats.lamp, x, 5.0, 2.6, false);
    mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 10), mats.gold, x, 5.24, 2.6, false);
    mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 10), mats.gold, x, 4.76, 2.6, false);
  }

  /* ---------------------------------------------------------------- 瓦顶 */
  const roofGeo = new THREE.ConeGeometry(9.3, 3.2, 4);
  roofGeo.rotateY(Math.PI / 4);
  const roof = mesh(roofGeo, mats.roof, 0, 7.4, -0.1);
  // 压扁成矩形屋顶，覆盖 13×8 的台身
  roof.scale.z = 0.68;
  mesh(new THREE.CylinderGeometry(0.1, 0.22, 0.9, 8), mats.gold, 0, 9.15, -0.1);
  mesh(new THREE.SphereGeometry(0.28, 10, 8), mats.gold, 0, 9.7, -0.1);

  /* ---------------------------------------------------------------- 两面幡旗 */
  for (const sx of [-1, 1]) {
    const x = sx * 7.9;
    const z = 2.9;
    mesh(new THREE.CylinderGeometry(0.06, 0.08, 5.8, 8), mats.wood, x, 2.9, z);
    mesh(new THREE.SphereGeometry(0.12, 8, 6), mats.gold, x, 5.86, z, false);
    box(0.9, 1.6, 0.03, mats.red, x + sx * 0.52, 4.6, z, false);
    box(0.96, 1.68, 0.02, mats.gold, x + sx * 0.52, 4.6, z - 0.03, false);
  }

  /* ---------------------------------------------------------------- 三级看台 */
  /* 向城心铺开，最外一级正好压在环路外缘（r≈82），不越出坊间街面。 */
  const tiers: Array<[number, number, number, number]> = [
    [16, 0.22, 1.5, 5.8],
    [18, 0.4, 1.5, 7.4],
    [20, 0.6, 1.5, 9.1],
  ];
  for (const [w, h, d, z] of tiers) {
    box(w, h, d, mats.stone, 0, h / 2, z, false);
    box(w + 0.3, 0.08, d + 0.2, mats.stoneDark, 0, h + 0.02, z, false);
  }

  return root;
}

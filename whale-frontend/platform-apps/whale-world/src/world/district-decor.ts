/**
 * 内城坊门氛围件：把「一道墙 + 一个门洞」补成一座像有人住的坊。
 *
 * <p>坊墙和匾额已经存在，但从环路上看十二坊仍然只是十二个灰盒子门洞。
 * 这里在坊门前后加六类小件：门墩石、三级门阶、一对灯笼、拴马桩、旗杆与幡、
 * 门楣挂饰。全部是程序化几何，12 坊共用同一套实现，最终由
 * `batchStaticContainer` 按材质合批，不会增加常驻 draw call 的数量级。</p>
 *
 * <p>坐标约定与 `city.ts` 建坊墙时一致：局部原点在坊中心，+z 朝圆心（坊门），
 * 门洞半宽 {@link DistrictDecorSpec.gateHalf}。</p>
 */

import * as THREE from 'three';

export interface DistrictDecorMaterials {
  /** 石作：门墩、门阶、拴马桩 */
  stone: THREE.Material;
  /** 深色石 / 压顶 */
  stoneDark: THREE.Material;
  /** 木作：旗杆、挂饰 */
  wood: THREE.Material;
  /** 朱红：幡、灯笼穗 */
  red: THREE.Material;
  /** 描金：灯笼盖、旗杆顶 */
  gold: THREE.Material;
  /** 灯笼自发光 */
  lamp: THREE.Material;
}

export interface DistrictDecorSpec {
  halfW: number;
  halfD: number;
  gateHalf: number;
}

export function createDistrictDecor(
  mats: DistrictDecorMaterials,
  spec: DistrictDecorSpec,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'district-decor';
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

  /* ---------------------------------------------------------------- 门墩石 */
  for (const sx of [-1, 1]) {
    const x = sx * (gateHalf + 1.15);
    add(new THREE.BoxGeometry(0.85, 0.55, 0.78), mats.stone, x, 0.28, HD - 0.1);
    add(new THREE.SphereGeometry(0.3, 10, 8), mats.stone, x, 0.72, HD - 0.1);
  }

  /* ---------------------------------------------------------------- 三级门阶 */
  /* 台阶向环路面铺开，宽逐级放大；只有 0.3m 高，不参与碰撞 */
  const steps: Array<[number, number, number]> = [
    [6.4, 0.12, HD + 0.45],
    [7.0, 0.2, HD + 0.85],
    [7.6, 0.28, HD + 1.25],
  ];
  for (const [w, h, z] of steps) {
    add(new THREE.BoxGeometry(w, h, 0.5), mats.stoneDark, 0, h / 2, z, false);
  }

  /* ---------------------------------------------------------------- 门楣灯笼 */
  for (const sx of [-1, 1]) {
    const x = sx * (gateHalf - 0.55);
    const z = HD - 0.45;
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 5), mats.wood, x, 5.05, z, false);
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.5, 10), mats.lamp, x, 4.75, z, false);
    add(new THREE.CylinderGeometry(0.19, 0.19, 0.09, 10), mats.gold, x, 5.03, z, false);
    add(new THREE.CylinderGeometry(0.19, 0.19, 0.09, 10), mats.gold, x, 4.47, z, false);
    add(new THREE.CylinderGeometry(0.035, 0.05, 0.34, 6), mats.red, x, 4.25, z, false);
  }

  /* ---------------------------------------------------------------- 拴马桩 */
  {
    const x = gateHalf + 2.2;
    add(new THREE.BoxGeometry(0.62, 0.24, 0.62), mats.stoneDark, x, 0.12, HD + 1.0);
    add(new THREE.BoxGeometry(0.26, 1.15, 0.26), mats.stone, x, 0.8, HD + 1.0);
    add(new THREE.SphereGeometry(0.2, 8, 6), mats.stone, x, 1.46, HD + 1.0);
  }

  /* ---------------------------------------------------------------- 旗杆与幡 */
  {
    const x = -(gateHalf + 2.2);
    const z = HD + 1.0;
    add(new THREE.CylinderGeometry(0.055, 0.075, 5.4, 8), mats.wood, x, 2.7, z);
    add(new THREE.SphereGeometry(0.12, 8, 6), mats.gold, x, 5.48, z, false);
    // 幡面：红底 + 金边，挂在旗杆一侧
    add(new THREE.BoxGeometry(0.96, 1.7, 0.03), mats.red, x + 0.56, 4.0, z, false);
    add(new THREE.BoxGeometry(1.02, 1.78, 0.02), mats.gold, x + 0.56, 4.0, z - 0.03, false);
    add(new THREE.BoxGeometry(0.24, 0.26, 0.24), mats.gold, x, 4.8, z, false);
  }

  /* ---------------------------------------------------------------- 门楣挂饰 */
  /* 两枚小铜铃夹在匾额两侧，补足门楣的横向节奏 */
  for (const sx of [-1, 1]) {
    const x = sx * 2.2;
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 5), mats.wood, x, 6.42, HD - 0.5, false);
    add(new THREE.ConeGeometry(0.16, 0.3, 8), mats.gold, x, 6.14, HD - 0.5, false);
  }

  return group;
}

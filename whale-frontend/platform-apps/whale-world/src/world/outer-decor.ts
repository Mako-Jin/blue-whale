/**
 * 外城九处入口氛围件：把「一座台基 + 一座殿」补成一处有招牌的市井去处。
 *
 * <p>外城诸司散在 r≈94 的外城带，没有坊墙可依附，从远处看只是九座小屋。
 * 这里按 nodeKey 在殿前补四种共性与一件主题小件：入口一对灯笼、招幌、
 * 前庭石栏，以及乐坊的戏台鼓、影戏院的海报架、清议堂的茶旗、邮驿的信匣、
 * 传信司的烽信杆、舆图司的地图石、观星台的星盘、智囊院的讲席、文库的书车。</p>
 *
 * <p>坐标与 {@code palace.ts} 同构：局部原点在殿中心，+z 为殿门朝向（建筑
 * 已按 {@code rotationDeg} 转向圆心）。全部为程序化静态几何，最终随
 * {@code outer-decor} 组按材质合批，不增加常驻 draw call 的数量级。</p>
 */

import * as THREE from 'three';

export interface OuterDecorMaterials {
  /** 汉白玉 / 台明 */
  stone: THREE.Material;
  /** 深色石 / 压顶 */
  stoneDark: THREE.Material;
  /** 木构 */
  wood: THREE.Material;
  /** 朱红：幡面、信匣、书封 */
  red: THREE.Material;
  /** 描金 / 铜饰 */
  gold: THREE.Material;
  /** 灯笼自发光 */
  lamp: THREE.Material;
}

export interface OuterDecorSpec {
  nodeKey: string;
  /** 殿身宽（city-layout.json 原值） */
  w: number;
  /** 殿身深（city-layout.json 原值） */
  d: number;
  /** 殿宇缩放（台基按 {@code (w+9)×(d+9)×scale} 展开） */
  scale: number;
}

/** 外城九处的 nodeKey，顺序与 city-layout.json 一致 */
export const OUTER_NODE_KEYS = [
  'yuefang-stage',
  'yingxi-stage',
  'qingyi-stage',
  'youyi-stage',
  'chuanxin-stage',
  'yutu-stage',
  'guanxing-stage',
  'zhinang-stage',
  'wenku-stage',
] as const;

export function createOuterDecor(mats: OuterDecorMaterials, spec: OuterDecorSpec): THREE.Group {
  const group = new THREE.Group();
  group.name = `outer-decor-${spec.nodeKey}`;

  const s = spec.scale;
  const halfW = ((spec.w + 9) / 2) * s;
  const halfD = ((spec.d + 9) / 2) * s;
  // 殿门台阶半宽（palace.ts 的台阶宽为 w*0.42*scale）
  const stepHalf = (spec.w * 0.42 * s) / 2;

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
    group.add(m);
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
  const cyl = (
    rTop: number,
    rBottom: number,
    h: number,
    seg: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    cast = true,
  ): THREE.Mesh => mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), mat, x, y, z, cast);
  const sph = (r: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh =>
    mesh(new THREE.SphereGeometry(r, 10, 8), mat, x, y, z);
  const cone = (
    r: number,
    h: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
  ): THREE.Mesh => mesh(new THREE.ConeGeometry(r, h, 8), mat, x, y, z);

  /* ---------------------------------------------------------------- 入口灯笼 */
  for (const sx of [-1, 1]) {
    const x = sx * (stepHalf + 0.95);
    const z = halfD + 0.75;
    cyl(0.05, 0.065, 2.6, 7, mats.wood, x, 1.3, z);
    cyl(0.24, 0.24, 0.34, 10, mats.lamp, x, 2.34, z, false);
    cyl(0.14, 0.14, 0.08, 10, mats.gold, x, 2.54, z, false);
    cyl(0.14, 0.14, 0.08, 10, mats.gold, x, 2.14, z, false);
    cyl(0.035, 0.05, 0.28, 6, mats.red, x, 1.96, z, false);
  }

  /* ---------------------------------------------------------------- 招幌 */
  {
    const x = -(stepHalf + 2.35);
    const z = halfD + 1.5;
    cyl(0.06, 0.08, 4.6, 8, mats.wood, x, 2.3, z);
    sph(0.12, mats.gold, x, 4.66, z);
    // 幡面：红底金边，挂在旗杆一侧
    box(0.98, 1.7, 0.03, mats.red, x + 0.58, 3.5, z, false);
    box(1.04, 1.78, 0.02, mats.gold, x + 0.58, 3.5, z - 0.03, false);
    box(0.22, 0.24, 0.22, mats.gold, x, 4.2, z, false);
  }

  /* ---------------------------------------------------------------- 前庭石栏 */
  for (const sx of [-1, 1]) {
    const xa = sx * (stepHalf + 0.75);
    const xb = sx * halfW * 0.92;
    const z = halfD + 0.95;
    box(Math.abs(xb - xa), 0.16, 0.18, mats.stoneDark, (xa + xb) / 2, 0.72, z);
    for (const f of [0, 0.5, 1]) {
      const px = xa + (xb - xa) * f;
      box(0.18, 0.85, 0.18, mats.stone, px, 0.42, z);
    }
  }

  /* ---------------------------------------------------------------- 主题小件 */
  const x0 = stepHalf + 2.35;
  const z0 = halfD + 1.55;
  switch (spec.nodeKey) {
    case 'yuefang-stage': {
      /* 乐坊：戏台鼓——鼓架 + 两面鼓钉，旁边一杆小幡 */
      box(0.12, 1.2, 0.12, mats.wood, x0 - 0.62, 0.6, z0);
      box(0.12, 1.2, 0.12, mats.wood, x0 + 0.62, 0.6, z0);
      box(1.42, 0.1, 0.12, mats.wood, x0, 1.02, z0);
      const drum = cyl(0.42, 0.42, 0.62, 14, mats.red, x0, 1.12, z0);
      drum.rotation.z = Math.PI / 2;
      for (const sx of [-1, 1]) {
        const ring = mesh(
          new THREE.TorusGeometry(0.43, 0.035, 6, 16),
          mats.gold,
          x0 + sx * 0.32,
          1.12,
          z0,
          false,
        );
        ring.rotation.y = Math.PI / 2;
      }
      cyl(0.045, 0.06, 2.8, 7, mats.wood, x0 + 1.15, 1.4, z0);
      box(0.72, 1.0, 0.03, mats.red, x0 + 1.51, 2.15, z0, false);
      break;
    }
    case 'yingxi-stage': {
      /* 影戏院：海报架——双柱木框，上方两只胶片盘 */
      for (const sx of [-1, 1]) {
        cyl(0.06, 0.07, 2.2, 7, mats.wood, x0 + sx * 0.9, 1.1, z0);
      }
      box(2.1, 1.5, 0.06, mats.gold, x0, 1.55, z0 - 0.02, false);
      box(1.9, 1.3, 0.08, mats.red, x0, 1.55, z0 + 0.03, false);
      for (const sx of [-1, 1]) {
        const reel = cyl(0.22, 0.22, 0.12, 12, mats.stoneDark, x0 + sx * 0.5, 2.45, z0, false);
        reel.rotation.x = Math.PI / 2;
      }
      break;
    }
    case 'qingyi-stage': {
      /* 清议堂：茶旗——一杆方旗，旗下一张茶桌与铜壶 */
      cyl(0.05, 0.07, 3.8, 7, mats.wood, x0 - 0.9, 1.9, z0);
      box(1.0, 1.3, 0.03, mats.red, x0 - 0.36, 3.0, z0, false);
      box(1.06, 1.36, 0.02, mats.gold, x0 - 0.36, 3.0, z0 - 0.03, false);
      box(1.4, 0.12, 0.9, mats.wood, x0 + 0.55, 0.74, z0);
      for (const sx of [-1, 1]) {
        box(0.1, 0.68, 0.8, mats.wood, x0 + 0.55 + sx * 0.62, 0.34, z0);
      }
      sph(0.26, mats.gold, x0 + 0.55, 1.02, z0);
      cyl(0.1, 0.14, 0.1, 8, mats.gold, x0 + 0.55, 1.3, z0);
      const spout = cyl(0.04, 0.06, 0.38, 6, mats.gold, x0 + 0.86, 1.04, z0, false);
      spout.rotation.z = -0.9;
      break;
    }
    case 'youyi-stage': {
      /* 邮驿：信匣——立柱红匣，旁边两只邮袋 */
      box(0.18, 1.5, 0.18, mats.wood, x0, 0.75, z0);
      box(0.9, 0.6, 0.55, mats.red, x0, 1.62, z0);
      box(0.6, 0.06, 0.02, mats.gold, x0, 1.76, z0 + 0.29, false);
      box(1.02, 0.1, 0.66, mats.gold, x0, 1.97, z0);
      for (const sx of [-1, 1]) {
        sph(0.28, mats.stoneDark, x0 + sx * 0.75, 0.3, z0 + 0.25);
        cone(0.12, 0.22, mats.wood, x0 + sx * 0.75, 0.62, z0 + 0.25);
      }
      break;
    }
    case 'chuanxin-stage': {
      /* 传信司：烽信杆——高杆 + 吊斗 + 火苗，横臂挂三面小旗 */
      cyl(0.06, 0.09, 4.6, 8, mats.wood, x0, 2.3, z0);
      box(1.25, 0.08, 0.08, mats.wood, x0, 3.6, z0);
      cyl(0.34, 0.26, 0.42, 10, mats.stoneDark, x0, 4.1, z0);
      cone(0.24, 0.5, mats.lamp, x0, 4.56, z0);
      for (const sx of [-1, 0, 1]) {
        box(0.26, 0.4, 0.02, mats.red, x0 + sx * 0.38, 3.28, z0, false);
      }
      break;
    }
    case 'yutu-stage': {
      /* 舆图司：地图石——石座上一方倾斜的石板，板上刻罗盘 */
      box(1.6, 0.25, 1.1, mats.stoneDark, x0, 0.13, z0);
      box(1.1, 0.6, 0.5, mats.stone, x0, 0.55, z0);
      const slab = box(1.7, 0.12, 1.15, mats.stone, x0, 1.0, z0);
      slab.rotation.x = -0.45;
      const plate = cyl(0.3, 0.3, 0.02, 16, mats.gold, x0, 1.16, z0, false);
      plate.rotation.x = -0.45;
      box(0.52, 0.02, 0.05, mats.gold, x0, 1.16, z0, false);
      box(0.05, 0.02, 0.52, mats.gold, x0, 1.16, z0, false);
      for (const sx of [-1, 1]) {
        box(0.12, 0.5, 0.12, mats.wood, x0 + sx * 0.95, 0.25, z0);
      }
      break;
    }
    case 'guanxing-stage': {
      /* 观星台：星盘石——石座上三只铜环，中心一颗红星 */
      box(1.3, 0.2, 1.3, mats.stoneDark, x0, 0.1, z0);
      cyl(0.55, 0.65, 1.0, 12, mats.stone, x0, 0.7, z0);
      const ringA = mesh(
        new THREE.TorusGeometry(0.62, 0.035, 6, 24),
        mats.gold,
        x0,
        1.75,
        z0,
        false,
      );
      ringA.rotation.x = Math.PI / 2;
      const ringB = mesh(
        new THREE.TorusGeometry(0.58, 0.032, 6, 24),
        mats.gold,
        x0,
        1.75,
        z0,
        false,
      );
      ringB.rotation.set(0.9, 0.4, 0);
      const ringC = mesh(
        new THREE.TorusGeometry(0.54, 0.03, 6, 24),
        mats.gold,
        x0,
        1.75,
        z0,
        false,
      );
      ringC.rotation.set(1.4, 0, 0.8);
      sph(0.13, mats.lamp, x0, 1.75, z0);
      break;
    }
    case 'zhinang-stage': {
      /* 智囊院：讲席——一张讲案、一卷简册、一杆讲幡与一只坐墩 */
      box(0.7, 0.85, 0.45, mats.wood, x0, 0.43, z0);
      const desk = box(0.9, 0.1, 0.6, mats.wood, x0, 0.92, z0);
      desk.rotation.x = -0.5;
      const scroll = cyl(0.09, 0.09, 0.8, 8, mats.red, x0, 1.08, z0, false);
      scroll.rotation.z = Math.PI / 2;
      cyl(0.05, 0.07, 3.4, 7, mats.wood, x0 + 1.2, 1.7, z0 - 0.15);
      box(0.86, 1.2, 0.03, mats.red, x0 + 1.64, 2.7, z0 - 0.15, false);
      cyl(0.28, 0.3, 0.42, 10, mats.wood, x0 - 1.0, 0.21, z0 + 0.35);
      break;
    }
    case 'wenku-stage': {
      /* 文库：书车——两轮板车，车上三摞书 */
      box(1.2, 0.45, 0.7, mats.wood, x0, 0.55, z0);
      for (const sx of [-1, 1]) {
        const wheel = cyl(0.3, 0.3, 0.1, 12, mats.stoneDark, x0 + sx * 0.66, 0.3, z0);
        wheel.rotation.z = Math.PI / 2;
      }
      box(0.08, 0.08, 0.8, mats.wood, x0, 0.85, z0 - 0.68);
      for (const sx of [-1, 0, 1]) {
        const bx = x0 + sx * 0.38;
        box(0.32, 0.08, 0.5, mats.red, bx, 0.82, z0);
        box(0.28, 0.08, 0.46, mats.gold, bx, 0.9, z0);
        box(0.3, 0.08, 0.48, mats.wood, bx, 0.98, z0);
      }
      break;
    }
    default:
      /* 非外城节点只保留四类共性件 */
      break;
  }

  return group;
}

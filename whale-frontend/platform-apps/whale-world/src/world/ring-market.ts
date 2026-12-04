/**
 * 环城市集摊棚：在十二坊之间的空档里支起一圈摊位。
 *
 * <p>十二坊沿 r=76 的环路均分，每坊 30°、坊宽约 26 米，相邻坊之间还剩约
 * 20 米的街面。此前这些空档只有一条环形路，走一圈像穿过一条空街。这里在
 * 每个空档的内外两侧各支一只摊棚，柜台、布棚、货箱、灯笼、幌子齐备，形成
 * 「循着环路逛一圈市集」的观感。</p>
 *
 * <p><b>避开四条御道</b>：十二个空档里有四个正好压在南北/东西御道上
 * （0° / 90° / 180° / 270°），这些位置不摆摊，否则会拦住主路。</p>
 *
 * <p>摊位是静态装饰，不进碰撞；与坊门灯笼一样，玩家可以穿过，但刻意摆在
 * 环路内外缘，不占中间的人行线。</p>
 */

import * as THREE from 'three';
import { CITY_GEOMETRY, DISTRICTS } from './layout';

export interface MarketMaterials {
  /** 柜台与棚柱 */
  wood: THREE.Material;
  /** 布棚与幌子 */
  red: THREE.Material;
  /** 货箱描金、灯顶 */
  gold: THREE.Material;
  /** 灯笼 */
  lamp: THREE.Material;
  /** 筐与压石 */
  stoneDark: THREE.Material;
}

/** 摊位距环路的径向偏移（内圈 / 外圈） */
const ROW_OFFSET = 8;

/** 判断空档是否压在御道上（0/90/180/270° 时 sin(2θ)≈0） */
function isAxisGap(mid: number): boolean {
  return Math.abs(Math.sin(2 * mid)) < 0.25;
}

/**
 * 十二坊之间可摆摊的空档角（弧度，世界 atan2(z, x)）。
 *
 * <p>返回 8 个角度：30/60/120/150/210/240/300/330 度这一组，
 * 四个正方位让给御道。</p>
 */
export function marketGapAngles(): number[] {
  const angles = DISTRICTS.map((d) => Math.atan2(d.z, d.x)).sort((a, b) => a - b);
  const tape = Math.PI * 2;
  const mids: number[] = [];
  for (let i = 0; i < angles.length; i += 1) {
    const a = angles[i];
    const b = i === angles.length - 1 ? angles[0] + tape : angles[i + 1];
    mids.push(a + (b - a) / 2);
  }
  return mids.filter((mid) => !isAxisGap(mid));
}

/** 建环城市集：每个空档内外两侧各一只摊位。 */
export function createRingMarket(mats: MarketMaterials): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ring-market';
  const R = CITY_GEOMETRY.ringRoadRadius;

  marketGapAngles().forEach((mid, index) => {
    for (const [row, faceOutward] of [
      [R - ROW_OFFSET, true],
      [R + ROW_OFFSET, false],
    ] as const) {
      const x = row * Math.cos(mid);
      const z = row * Math.sin(mid);
      // 摊面 +z 朝向街心：内圈朝外、外圈朝内
      const dirX = faceOutward ? Math.cos(mid) : -Math.cos(mid);
      const dirZ = faceOutward ? Math.sin(mid) : -Math.sin(mid);
      const stall = buildStall(mats, (index + (faceOutward ? 0 : 1)) % 3);
      stall.position.set(x, 0, z);
      stall.rotation.y = Math.atan2(dirX, dirZ);
      group.add(stall);
    }
  });

  return group;
}

/** 一只摊棚：柜台、四柱布棚、三样货、两只筐、一盏灯、一面幌子。 */
function buildStall(mats: MarketMaterials, variant: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'market-stall';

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
    g.add(m);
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

  // 柜台与台面红布
  box(2.6, 0.85, 1.0, mats.wood, 0, 0.425, 0.35);
  box(2.8, 0.1, 1.2, mats.red, 0, 0.9, 0.35, false);
  // 四根棚柱
  for (const sx of [-1, 1]) {
    for (const z of [0.85, -0.45]) {
      box(0.1, 2.4, 0.1, mats.wood, sx * 1.25, 1.2, z);
    }
  }
  // 布棚与檐口幌布
  const canopy = box(3.0, 0.14, 2.0, mats.red, 0, 2.45, 0.2, false);
  canopy.rotation.x = -0.06;
  box(3.0, 0.34, 0.04, mats.red, 0, 2.24, 1.16, false);
  box(3.0, 0.06, 0.06, mats.gold, 0, 2.4, 1.16, false);

  // 三样货：颜色与高度随 variant 轮换，避免整圈一模一样
  for (let i = 0; i < 3; i += 1) {
    const gx = -0.8 + i * 0.8;
    const mat = (i + variant) % 2 === 0 ? mats.gold : mats.red;
    box(0.38, 0.22 + ((i + variant) % 3) * 0.06, 0.38, mat, gx, 1.06, 0.35, false);
  }
  // 两只箩筐
  for (const sx of [-1, 1]) {
    mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.4, 10), mats.stoneDark, sx * 1.62, 0.2, 0.5);
  }
  // 灯笼：杆比棚高出半米
  mesh(new THREE.CylinderGeometry(0.05, 0.065, 3.0, 7), mats.wood, 1.7, 1.5, -0.35);
  mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.32, 10), mats.lamp, 1.7, 2.92, -0.35, false);
  mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 10), mats.gold, 1.7, 3.1, -0.35, false);
  // 幌子：variant 0 挂三角布，其余挂木牌
  if (variant === 0) {
    box(0.7, 0.9, 0.03, mats.red, 1.24, 1.95, 1.18, false);
  } else {
    box(0.8, 0.5, 0.06, mats.gold, 1.24, 1.9, 1.18, false);
  }

  return g;
}

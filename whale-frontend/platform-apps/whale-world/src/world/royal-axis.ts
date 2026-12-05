/**
 * 皇城中轴礼制序列：御道 → 金水河三桥 → 华表 → 太和门牌楼 → 广场 → 数枢殿
 * → 后寝 → 御花园。
 *
 * <p>改造前皇城是「中间一座主殿 + 东西两列配殿 + 南门」的九宫格，读起来像
 * 一个园区里的九栋楼，而不是一座宫城。紫禁城的核心不是九宫格，而是<b>中轴
 * 上的门—庭—殿序列</b>：从南门进来先过金水桥、再穿牌楼、再上御道，视线一路
 * 被收束又放开。这里用程序化几何补上这条序列，全部按材质合批，常驻约 10 个
 * draw call。</p>
 *
 * <p><b>纯装饰，不进碰撞</b>：御道与桥面只有几厘米高，华表/铜缸/牌楼柱都在
 * 动线两侧。若给它们加碰撞，玩家会被一根看不见的柱子卡住，比穿过去更糟；
 * 真正的「走不过去」由皇城墙、殿台基与后寝的 SCENERY 碰撞盒负责。</p>
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface RoyalAxisMaterials {
  /** 汉白玉 / 台明 */
  stone: THREE.Material;
  /** 青石 / 墙基 */
  ashlar: THREE.Material;
  /** 宫墙红 */
  red: THREE.Material;
  /** 深红梁枋 */
  redDark: THREE.Material;
  /** 描金 / 铜饰 */
  gold: THREE.Material;
  /** 木构 */
  wood: THREE.Material;
  /** 黄琉璃瓦 */
  roof: THREE.Material;
  /** 金水河水面 */
  water: THREE.Material;
  /** 灯笼自发光 */
  lamp: THREE.Material;
  /** 御花园树冠 */
  leaf: THREE.Material;
}

export interface RoyalAxisOptions {
  /** 低画质档关闭铜缸、日晷、灯柱等小件（e2e 软渲染不追帧） */
  detail?: boolean;
}

function boxG(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  ry = 0,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ry !== 0) g.rotateY(ry);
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

function coneG(
  r: number,
  h: number,
  seg: number,
  x: number,
  y: number,
  z: number,
  ry = 0,
): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(r, h, seg);
  if (ry !== 0) g.rotateY(ry);
  g.translate(x, y, z);
  return g.toNonIndexed();
}

/**
 * 建造皇城中轴装饰组。
 *
 * <p>坐标与 `city-layout.json` 同源：皇城墙半径 30、南门在 z=+30，数枢殿
 * 中心 (0,-8)、台基前沿 z=2。因此序列落在 z ∈ [2, 30] 这段 28 米的中轴上。</p>
 */
export function createRoyalAxis(
  mats: RoyalAxisMaterials,
  options: RoyalAxisOptions = {},
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'royal-axis';
  const detail = options.detail !== false;
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const put = (mat: THREE.Material, geo: THREE.BufferGeometry) => {
    const list = buckets.get(mat);
    if (list) list.push(geo);
    else buckets.set(mat, [geo]);
  };

  /* ---------------------------------------------------------------- 御道 */
  /* 金水河横穿中轴（z≈23），御道被切成南段（桥南）与北段（桥北到殿前）。 */
  const ROAD_Z0 = 1.8; // 数枢殿台基前沿
  const ROAD_Z1 = 21.6; // 桥北岸
  const ROAD_Z2 = 24.8; // 桥南岸
  const ROAD_Z3 = 29.8; // 皇城南门内缘
  const roadW = 5.2;

  const roadSegs: Array<[number, number]> = [
    [ROAD_Z0, ROAD_Z1],
    [ROAD_Z2, ROAD_Z3],
  ];
  for (const [z0, z1] of roadSegs) {
    const len = z1 - z0;
    const cz = (z0 + z1) / 2;
    put(mats.stone, boxG(roadW, 0.1, len, 0, 0.05, cz));
    for (const sx of [-1, 1]) {
      put(mats.ashlar, boxG(0.34, 0.2, len, sx * (roadW / 2 + 0.17), 0.1, cz));
    }
  }

  /* ---------------------------------------------------------------- 金水河 */
  put(mats.water, boxG(11.0, 0.06, 3.2, 0, 0.0, 23.2));
  for (const z of [ROAD_Z1 - 0.2, ROAD_Z2 + 0.2]) {
    put(mats.ashlar, boxG(11.6, 0.34, 0.4, 0, 0.17, z));
  }
  // 三座桥：中桥宽 3.0，侧桥宽 1.5；桥面比御道略高，栏杆压边
  const bridges: Array<[number, number]> = [
    [0, 3.0],
    [-3.6, 1.5],
    [3.6, 1.5],
  ];
  for (const [bx, bw] of bridges) {
    put(mats.stone, boxG(bw, 0.2, 3.9, bx, 0.12, 23.2));
    for (const sx of [-1, 1]) {
      const rx = bx + sx * (bw / 2 + 0.06);
      put(mats.ashlar, boxG(0.14, 0.52, 3.9, rx, 0.48, 23.2));
      for (const z of [21.55, 23.2, 24.85]) {
        put(mats.ashlar, boxG(0.22, 0.68, 0.22, rx, 0.34, z));
      }
    }
  }

  /* ---------------------------------------------------------------- 华表 */
  if (detail) {
    for (const sx of [-1, 1]) {
      const x = sx * 6.6;
      const z = 27.0;
      put(mats.stone, boxG(1.2, 0.3, 1.2, x, 0.15, z));
      put(mats.stone, cylG(0.52, 0.62, 0.5, 12, x, 0.55, z));
      put(mats.stone, cylG(0.2, 0.26, 4.6, 10, x, 3.1, z));
      put(mats.stone, boxG(1.5, 0.18, 0.34, x, 4.45, z));
      put(mats.stone, cylG(0.42, 0.42, 0.16, 12, x, 5.05, z));
      put(mats.stone, boxG(0.36, 0.5, 0.36, x, 5.35, z));
    }
  }

  /* ---------------------------------------------------------------- 铜缸 / 日晷 */
  if (detail) {
    for (const sx of [-1, 1]) {
      const x = sx * 3.4;
      const z = 4.8;
      put(mats.gold, cylG(0.46, 0.56, 0.72, 14, x, 0.62, z));
      put(mats.gold, cylG(0.6, 0.58, 0.1, 14, x, 1.02, z));
      put(mats.water, cylG(0.5, 0.5, 0.03, 14, x, 1.0, z));
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * Math.PI * 2;
        put(
          mats.gold,
          cylG(0.06, 0.08, 0.26, 6, x + Math.cos(a) * 0.34, 0.13, z + Math.sin(a) * 0.34),
        );
      }
    }
    // 日晷：石座 + 晷盘 + 斜置晷针
    const sx = 5.4;
    const sz = 1.4;
    put(mats.stone, boxG(1.0, 0.7, 1.0, sx, 0.35, sz));
    put(mats.stone, cylG(0.72, 0.72, 0.12, 16, sx, 0.76, sz));
    put(mats.gold, boxG(0.08, 0.9, 0.22, sx, 1.24, sz, 0.5));
  }

  /* ---------------------------------------------------------------- 东西廊庑 */
  /* 贴着皇城墙内侧，从北端接到南端。侧殿台基外缘约 x=±26.6，廊庑落在
     x=26.6–28.6 的窄带里，不压侧殿。 */
  for (const sx of [-1, 1]) {
    const innerX = sx * 26.6;
    const backX = sx * 28.35;
    const len = 48;
    put(mats.ashlar, boxG(2.4, 0.28, len, sx * 27.45, 0.14, 0));
    put(mats.red, boxG(0.28, 2.8, len, backX, 1.7, 0));
    put(mats.ashlar, boxG(0.7, 0.3, len, sx * 28.6, 0.15, 0));
    for (let z = -21; z <= 21; z += 6) {
      put(mats.red, cylG(0.17, 0.19, 3.2, 10, innerX, 1.9, z));
      put(mats.stone, cylG(0.3, 0.32, 0.24, 10, innerX, 0.12, z));
    }
    put(mats.redDark, boxG(2.6, 0.3, len + 0.4, sx * 27.45, 3.45, 0));
    // 两坡屋面：沿 z 的两片瓦，向内侧倾斜
    put(mats.roof, boxG(1.9, 0.16, len + 0.6, sx * 27.0, 3.78, 0, 0));
    put(mats.roof, boxG(1.6, 0.18, len + 0.6, sx * 28.1, 4.0, 0, 0));
    put(mats.gold, boxG(0.22, 0.2, len + 0.6, backX, 4.12, 0));
  }

  /* ---------------------------------------------------------------- 四座角楼 */
  if (detail) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = sx * 28.0;
        const z = sz * 28.0;
        put(mats.stone, boxG(3.0, 0.6, 3.0, x, 0.3, z));
        put(mats.red, boxG(2.6, 3.0, 2.6, x, 2.1, z));
        put(mats.redDark, boxG(2.0, 2.0, 2.0, x, 4.6, z));
        put(mats.roof, coneG(2.2, 1.1, 4, x, 6.15, z, Math.PI / 4));
        put(mats.gold, cylG(0.1, 0.14, 0.5, 8, x, 6.95, z));
      }
    }
  }

  /* ---------------------------------------------------------------- 太和门牌楼 */
  /* 三开间牌楼：四根红柱，中间高、两侧低。纯框架不设墙，玩家从柱间穿过，
     不需要额外碰撞；视觉上把「广场」与「殿前」分成两进院落。 */
  {
    const z = 13.0;
    for (const x of [-8.2, -3.4, 3.4, 8.2]) {
      put(mats.stone, boxG(1.0, 0.5, 1.0, x, 0.25, z));
      put(mats.red, boxG(0.5, 4.8, 0.5, x, 2.9, z));
    }
    put(mats.redDark, boxG(17.2, 0.45, 0.55, 0, 5.0, z));
    put(mats.gold, boxG(17.6, 0.18, 0.7, 0, 5.28, z));
    put(mats.roof, boxG(7.6, 0.24, 2.2, 0, 5.6, z));
    put(mats.gold, boxG(7.9, 0.2, 0.5, 0, 5.82, z));
    for (const sx of [-1, 1]) {
      put(mats.roof, boxG(4.4, 0.2, 1.8, sx * 5.8, 5.45, z));
      put(mats.gold, boxG(4.6, 0.16, 0.4, sx * 5.8, 5.62, z));
    }
    put(mats.gold, boxG(1.8, 0.5, 0.08, 0, 4.15, z + 0.32));
  }

  /* ---------------------------------------------------------------- 灯柱 */
  if (detail) {
    for (const sx of [-1, 1]) {
      for (const z of [8.5, 18.5]) {
        const x = sx * 4.8;
        put(mats.wood, cylG(0.11, 0.15, 3.6, 8, x, 1.8, z));
        put(mats.gold, cylG(0.34, 0.34, 0.08, 10, x, 3.62, z));
        put(mats.lamp, cylG(0.3, 0.26, 0.44, 10, x, 3.92, z));
        put(mats.roof, coneG(0.42, 0.3, 8, x, 4.28, z));
      }
    }
  }

  /* ---------------------------------------------------------------- 后寝 */
  /* 数枢殿以北的第二进院落。台基略小于 SCENERY 碰撞盒（13×8 vs 14×9），
     玩家不会踩进墙体也不会悬空。 */
  {
    const hz = -20;
    put(mats.stone, boxG(13, 0.6, 8, 0, 0.3, hz));
    put(mats.red, boxG(11, 3.4, 6, 0, 2.3, hz));
    put(mats.redDark, boxG(11.6, 0.45, 6.6, 0, 4.05, hz));
    put(mats.wood, boxG(2.4, 2.4, 0.18, 0, 1.8, hz + 3.05));
    put(mats.roof, boxG(12.4, 0.3, 7.4, 0, 4.35, hz));
    put(mats.roof, coneG(8.4, 1.9, 4, 0, 5.3, hz, Math.PI / 4));
    put(mats.gold, boxG(9.6, 0.18, 0.5, 0, 6.3, hz));
    if (detail) {
      for (const x of [-4.6, -1.6, 1.6, 4.6]) {
        put(mats.red, cylG(0.2, 0.22, 3.2, 10, x, 2.2, hz + 3.2));
      }
      put(mats.gold, boxG(1.9, 0.55, 0.1, 0, 3.9, hz + 3.16));
    }
  }

  /* ---------------------------------------------------------------- 御花园 */
  /* 后寝以北到皇城北墙之间的窄带：铺地 + 中轴小径 + 两株松 + 湖石。
     纯装饰，玩家可以走进花园，不设碰撞。 */
  {
    const gz = -26.4;
    put(mats.stone, boxG(20, 0.08, 4.6, 0, 0.04, gz));
    put(mats.ashlar, boxG(3.2, 0.12, 4.8, 0, 0.12, gz));
    if (detail) {
      for (const sx of [-1, 1]) {
        const x = sx * 6.4;
        put(mats.wood, cylG(0.22, 0.28, 1.2, 8, x, 0.6, gz));
        put(mats.leaf, coneG(1.9, 2.2, 10, x, 2.0, gz));
        put(mats.leaf, coneG(1.5, 1.8, 10, x, 3.1, gz));
        put(mats.leaf, coneG(1.1, 1.4, 10, x, 4.0, gz));
      }
      for (const [x, y, z, w, h, d] of [
        [-3.6, 0.6, -27.2, 1.8, 1.2, 1.4],
        [-2.4, 0.4, -26.9, 1.2, 0.8, 1.0],
        [3.7, 0.5, -27.3, 1.6, 1.0, 1.2],
      ] as Array<[number, number, number, number, number, number]>) {
        put(mats.stone, boxG(w, h, d, x, y, z));
      }
    }
  }

  /* ---------------------------------------------------------------- 合批 */
  for (const [mat, list] of buckets) {
    if (list.length === 0) continue;
    const geo = list.length === 1 ? list[0] : mergeGeometries(list, false);
    if (!geo) continue;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = 'royal-axis-part';
    group.add(mesh);
  }
  return group;
}

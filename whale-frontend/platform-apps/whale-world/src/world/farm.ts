/**
 * 南郊农庄场景（第一个游戏类的几何层）。
 *
 * <p>全部程序化几何：农舍、围栏、院门、水井、田埂、稻草人与 32 块菜畦。
 * 静态件按顶点色合并成 **1 个 mesh**（1 次绘制），作物用 **1 个 InstancedMesh**
 * 表示 32 块地的苗情——成熟度只改实例缩放与颜色，不重建网格。这样新增
 * 农庄只占约 2 个 draw call，城中仍有性能余量。</p>
 *
 * <p>作物颜色：空地缩放为 0；苗期用作物叶色、成熟用果实色。季候停长时
 * 视觉不变（生长状态由 farm-plots.ts 推）。</p>
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Blocker } from './collision';
import { cropOf } from './farm-crops';
import { FARM, FARM_PLOT_POSITIONS } from './farm-layout';
import { FARM_PLOT_COUNT, growthOf, type PlotState } from './farm-plots';

export interface FarmOptions {
  /** 院门牌面材质（i18n 动态纹理，由 city.ts 注入） */
  sign: (name: string) => THREE.Material;
}

export interface Farm {
  /** 静态件 + 作物实例（挂到场景） */
  group: THREE.Group;
  /** 农舍、水井与围栏碰撞 */
  blockers: Blocker[];
  /** 按最新地块状态刷新苗情（每秒调用一次即可） */
  update(plots: readonly PlotState[], now: number, season: number): void;
  dispose(): void;
}

const COLORS = {
  earth: 0x8a6a44,
  soil: 0x4a3524,
  soilEdge: 0x6a4a30,
  stone: 0x9a9484,
  wood: 0x6a4a2c,
  woodDark: 0x4a3220,
  thatch: 0xa8853f,
  leaf: 0x4f7a34,
  leafLight: 0x6a8a3a,
  straw: 0xc8a850,
  red: 0xa83a2a,
  paper: 0xe8dcc0,
  white: 0xf2eee2,
} as const;

/** 给几何刷一层顶点色（所有静态件最后合成一张 vertexColors 材质） */
function paint(geo: THREE.BufferGeometry, hex: number): void {
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const color = new THREE.Color(hex);
  for (let i = 0; i < count; i += 1) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

export function createFarm(options: FarmOptions): Farm {
  const group = new THREE.Group();
  group.name = 'nanjiao-farm';

  const geos: THREE.BufferGeometry[] = [];
  const box = (
    w: number,
    h: number,
    d: number,
    color: number,
    x: number,
    y: number,
    z: number,
    ry = 0,
  ): void => {
    const geo = new THREE.BoxGeometry(w, h, d);
    if (ry) geo.rotateY(ry);
    geo.translate(x, y, z);
    paint(geo, color);
    geos.push(geo);
  };

  const { fence, house, well, plot } = FARM;

  /* ---------------------------------------------------------------- 台地与田埂 */
  box(60, 0.06, 36, COLORS.earth, FARM.center.x, 0.03, FARM.center.z);
  box(2.4, 0.05, FARM.fence.minZ + 4 - FARM.fence.minZ, COLORS.stone, 0, 0.07, 133.1);
  for (const p of FARM_PLOT_POSITIONS) {
    box(plot.w, 0.06, plot.d, COLORS.soil, p.x, 0.11, p.z);
    // 畦沿：四条薄边，让 32 块地在俯视时也读得出格子
    box(plot.w, 0.04, 0.08, COLORS.soilEdge, p.x, 0.11, p.z - plot.d / 2);
    box(plot.w, 0.04, 0.08, COLORS.soilEdge, p.x, 0.11, p.z + plot.d / 2);
    box(0.08, 0.04, plot.d, COLORS.soilEdge, p.x - plot.w / 2, 0.11, p.z);
    box(0.08, 0.04, plot.d, COLORS.soilEdge, p.x + plot.w / 2, 0.11, p.z);
  }

  /* ---------------------------------------------------------------- 围栏与院门 */
  const rail = (w: number, d: number, x: number, z: number): void => {
    box(w, 0.1, d, COLORS.wood, x, 0.62, z);
    box(w, 0.1, d, COLORS.wood, x, 1.05, z);
  };
  const postEvery = 4;
  for (let x = fence.minX; x <= fence.maxX; x += postEvery) {
    // 南侧（院门）留 6 米缺口：±3 米内的立柱不立
    if (Math.abs(x) >= FARM.gate.halfWidth) {
      box(0.22, 1.35, 0.22, COLORS.woodDark, x, 0.68, fence.minZ);
    }
    box(0.22, 1.35, 0.22, COLORS.woodDark, x, 0.68, fence.maxZ);
  }
  for (let z = fence.minZ; z <= fence.maxZ; z += postEvery) {
    box(0.22, 1.35, 0.22, COLORS.woodDark, fence.minX, 0.68, z);
    box(0.22, 1.35, 0.22, COLORS.woodDark, fence.maxX, 0.68, z);
  }
  rail(fence.maxX - fence.minX, 0.1, 0, fence.maxZ);
  rail(0.1, fence.maxZ - fence.minZ, fence.minX, (fence.minZ + fence.maxZ) / 2);
  rail(0.1, fence.maxZ - fence.minZ, fence.maxX, (fence.minZ + fence.maxZ) / 2);
  /** 南栏两段各 27 米：-30..-3 与 3..30 */
  const frontSeg = (fence.maxX - fence.minX) / 2 - FARM.gate.halfWidth;
  const frontCx = FARM.gate.halfWidth + frontSeg / 2;
  rail(frontSeg, 0.1, -frontCx, fence.minZ);
  rail(frontSeg, 0.1, frontCx, fence.minZ);
  // 院门两根高柱
  box(0.3, 2.6, 0.3, COLORS.woodDark, -FARM.gate.halfWidth, 1.3, fence.minZ);
  box(0.3, 2.6, 0.3, COLORS.woodDark, FARM.gate.halfWidth, 1.3, fence.minZ);
  box(FARM.gate.halfWidth * 2 + 0.8, 0.24, 0.26, COLORS.woodDark, 0, 2.5, fence.minZ);

  /* ---------------------------------------------------------------- 农舍 */
  const hx = house.x;
  const hz = house.z;
  box(house.w + 0.6, 0.3, house.d + 0.6, COLORS.stone, hx, 0.15, hz);
  // 后墙与两侧
  box(house.w, 2.6, 0.3, COLORS.earth, hx, 1.6, hz + house.d / 2);
  box(0.3, 2.6, house.d, COLORS.earth, hx - house.w / 2, 1.6, hz);
  box(0.3, 2.6, house.d, COLORS.earth, hx + house.w / 2, 1.6, hz);
  // 前墙留门洞：左右两段 + 门楣
  const doorHalf = 0.9;
  const sideW = (house.w - doorHalf * 2) / 2;
  box(sideW, 2.6, 0.3, COLORS.earth, hx - doorHalf - sideW / 2, 1.6, hz - house.d / 2);
  box(sideW, 2.6, 0.3, COLORS.earth, hx + doorHalf + sideW / 2, 1.6, hz - house.d / 2);
  box(doorHalf * 2, 0.6, 0.3, COLORS.earth, hx, 2.6, hz - house.d / 2);
  box(doorHalf * 2, 2.2, 0.12, COLORS.woodDark, hx, 1.25, hz - house.d / 2 + 0.1);
  // 四角柱
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(0.26, 2.7, 0.26, COLORS.woodDark, hx + sx * (house.w / 2), 1.5, hz + sz * (house.d / 2));
    }
  }
  // 草顶：四棱锥（绕 y 转 45° 让檐口与墙平行）
  const roof = new THREE.ConeGeometry(house.w * 0.78, 2.4, 4);
  roof.rotateY(Math.PI / 4);
  roof.translate(hx, 4.0, hz);
  paint(roof, COLORS.thatch);
  geos.push(roof);
  // 门廊
  box(3.6, 0.14, 2.0, COLORS.thatch, hx, 2.8, hz - house.d / 2 - 1.0);
  box(0.2, 2.8, 0.2, COLORS.wood, hx - 1.5, 1.4, hz - house.d / 2 - 1.8);
  box(0.2, 2.8, 0.2, COLORS.wood, hx + 1.5, 1.4, hz - house.d / 2 - 1.8);

  /* ---------------------------------------------------------------- 水井 */
  const wellRing = new THREE.CylinderGeometry(well.radius, well.radius + 0.12, 0.9, 10);
  wellRing.translate(well.x, 0.45, well.z);
  paint(wellRing, COLORS.stone);
  geos.push(wellRing);
  box(0.18, 1.5, 0.18, COLORS.wood, well.x - 0.9, 1.0, well.z);
  box(0.18, 1.5, 0.18, COLORS.wood, well.x + 0.9, 1.0, well.z);
  box(2.4, 0.14, 1.2, COLORS.thatch, well.x, 1.85, well.z);

  /* ---------------------------------------------------------------- 树与稻草人 */
  const tree = (x: number, z: number, scale: number): void => {
    const trunk = new THREE.CylinderGeometry(0.16 * scale, 0.22 * scale, 1.5 * scale, 7);
    trunk.translate(x, 0.75 * scale, z);
    paint(trunk, COLORS.wood);
    geos.push(trunk);
    const crown = new THREE.ConeGeometry(1.15 * scale, 2.4 * scale, 7);
    crown.translate(x, 2.25 * scale, z);
    paint(crown, COLORS.leaf);
    geos.push(crown);
  };
  tree(-27, 134.5, 1.1);
  tree(27, 134.5, 1.0);
  tree(-27, 164, 1.2);
  tree(27, 164, 1.1);
  tree(-14, 160.5, 0.9);
  // 东侧再添一株果树，鸡舍旁边不至于空着
  tree(23.5, 158.5, 1.0);

  const sc = FARM.scarecrow;
  box(0.16, 1.9, 0.16, COLORS.wood, sc.x, 0.95, sc.z);
  box(1.3, 0.12, 0.12, COLORS.wood, sc.x, 1.45, sc.z);
  box(0.34, 0.34, 0.34, COLORS.straw, sc.x, 1.9, sc.z);
  box(0.66, 0.5, 0.1, COLORS.red, sc.x, 1.35, sc.z + 0.1);

  /* ---------------------------------------------------------------- 农事册木牌（院门内侧） */
  const bd = FARM.board;
  box(0.12, 1.05, 0.12, COLORS.woodDark, bd.x - 0.45, 0.52, bd.z);
  box(0.12, 1.05, 0.12, COLORS.woodDark, bd.x + 0.45, 0.52, bd.z);
  box(1.1, 0.78, 0.1, COLORS.woodDark, bd.x, 1.16, bd.z);
  box(0.92, 0.58, 0.04, COLORS.paper, bd.x, 1.16, bd.z - 0.07);
  box(1.3, 0.08, 0.5, COLORS.thatch, bd.x, 1.6, bd.z);

  /* ---------------------------------------------------------------- 鸡舍（氛围件） */
  const cp = FARM.coop;
  box(3.4, 0.1, 2.4, COLORS.stone, cp.x, 0.05, cp.z);
  box(3, 1.2, 2, COLORS.wood, cp.x, 0.7, cp.z);
  box(3.6, 0.18, 2.6, COLORS.thatch, cp.x, 1.38, cp.z);
  box(0.8, 0.7, 0.06, COLORS.woodDark, cp.x, 0.48, cp.z - 1.02);
  for (const [cx, cz] of [
    [cp.x - 2.3, cp.z + 0.5],
    [cp.x - 1.6, cp.z + 1.0],
    [cp.x - 2.0, cp.z - 0.6],
  ] as const) {
    box(0.3, 0.26, 0.4, COLORS.white, cx, 0.15, cz);
    box(0.16, 0.2, 0.16, COLORS.white, cx, 0.34, cz - 0.12);
    box(0.08, 0.08, 0.1, COLORS.red, cx, 0.4, cz - 0.2);
  }

  /* ---------------------------------------------------------------- 合并静态件 */
  const staticMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
  const merged = mergeGeometries(geos, false);
  if (merged) {
    const mesh = new THREE.Mesh(merged, staticMaterial);
    mesh.name = 'farm-statics';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    for (const geo of geos) geo.dispose();
  } else {
    // 兜底：合并失败就逐件上屏（不会静默丢模型）
    for (const geo of geos) {
      const mesh = new THREE.Mesh(geo, staticMaterial);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }

  /* ---------------------------------------------------------------- 院门牌面 */
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.0), options.sign('南郊农庄'));
  sign.position.set(0, 2.06, fence.minZ - 0.16);
  sign.rotation.y = Math.PI;
  group.add(sign);

  /* ---------------------------------------------------------------- 作物实例 */
  const cropGeo = createCropGeometry();
  const cropMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const crops = new THREE.InstancedMesh(cropGeo, cropMat, FARM_PLOT_COUNT);
  crops.name = 'farm-crops';
  crops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  crops.frustumCulled = false;
  group.add(crops);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const update = (plots: readonly PlotState[], now: number, season: number): void => {
    for (let i = 0; i < FARM_PLOT_COUNT; i += 1) {
      const plot = plots[i];
      const point = FARM_PLOT_POSITIONS[i];
      const crop = cropOf(plot?.cropId ?? null);
      const growth = plot ? growthOf(plot, now, season) : null;
      const stage = growth?.stage ?? 'empty';
      const scale = stage === 'empty' ? 0 : stage === 'seed' ? 0.3 : stage === 'sprout' ? 0.68 : 1;
      dummy.position.set(point.x, 0.14, point.z);
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      crops.setMatrixAt(i, dummy.matrix);
      if (crop) {
        color.setHex(stage === 'ripe' ? crop.ripe : crop.leaf);
      } else {
        color.setHex(0xffffff);
      }
      crops.setColorAt(i, color);
    }
    crops.instanceMatrix.needsUpdate = true;
    if (crops.instanceColor) crops.instanceColor.needsUpdate = true;
  };

  /* 初始一帧按空地铺开，避免 InstancedMesh 首帧全堆在原点 */
  update([], Date.now(), 0);

  const blockers: Blocker[] = [
    { x: hx, z: hz, hx: house.w / 2 + 0.4, hz: house.d / 2 + 0.4, kind: 'scenery' },
    { x: well.x, z: well.z, hx: well.radius + 0.4, hz: well.radius + 0.4, kind: 'scenery' },
    { x: 0, z: fence.maxZ, hx: fence.maxX - fence.minX, hz: 0.35, kind: 'scenery' },
    { x: fence.minX, z: FARM.center.z, hx: 0.35, hz: fence.maxZ - fence.minZ, kind: 'scenery' },
    { x: fence.maxX, z: FARM.center.z, hx: 0.35, hz: fence.maxZ - fence.minZ, kind: 'scenery' },
    { x: -frontCx, z: fence.minZ, hx: frontSeg / 2, hz: 0.35, kind: 'scenery' },
    { x: frontCx, z: fence.minZ, hx: frontSeg / 2, hz: 0.35, kind: 'scenery' },
    // 农事册木牌与鸡舍：低矮但挡人，避免玩家从摆设中间穿过去
    { x: bd.x, z: bd.z, hx: 0.65, hz: 0.35, kind: 'scenery' },
    { x: cp.x, z: cp.z, hx: 1.9, hz: 1.4, kind: 'scenery' },
  ];

  return {
    group,
    blockers,
    update,
    dispose() {
      if (merged) merged.dispose();
      else for (const geo of geos) geo.dispose();
      staticMaterial.dispose();
      cropGeo.dispose();
      cropMat.dispose();
      crops.dispose();
      sign.geometry.dispose();
    },
  };
}

/** 一株作物的低模几何：一根茎 + 三片叶，合并成单几何供实例化 */
function createCropGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const stem = new THREE.BoxGeometry(0.07, 0.55, 0.07);
  stem.translate(0, 0.28, 0);
  parts.push(stem);
  for (let i = 0; i < 3; i += 1) {
    const leafGeo = new THREE.BoxGeometry(0.38, 0.05, 0.16);
    leafGeo.translate(0.16, 0.42 + i * 0.06, 0);
    leafGeo.rotateY((i * Math.PI * 2) / 3);
    parts.push(leafGeo);
  }
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (merged) return merged;
  // 理论上不会走到；保留一个兜底茎，避免返回 null
  const fallback = new THREE.BoxGeometry(0.07, 0.55, 0.07);
  fallback.translate(0, 0.28, 0);
  return fallback;
}

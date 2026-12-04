/**
 * 护城河：外墙外的方形水濠、石驳岸与四座门桥。
 *
 * <p>改造前外城只是一圈 10 米高的墙立在草地上，从高处看像「围起来的一片地」，
 * 不像一座有防御纵深的都城。护城河补上的是城墙外那层最容易被识别的城防符号：
 * 一道环形水濠、两岸石驳岸、四座正对城门的石桥。</p>
 *
 * <p><b>参数只有一份</b>：{@link MOAT} 同时被地形开槽（{@code terrain.ts}）、
 * 植被避让（{@code vegetation.ts}）与水面/驳岸/桥（本文件）读取。水面高度低于
 * 原地形，靠河道开槽把水露出来；若只铺水面不开槽，从岸上看就是一张贴地玻璃。</p>
 *
 * <p><b>纯装饰</b>：玩家被限制在 {@code OUTER - 4} 以内，走不到河边；桥也不进
 * 碰撞与寻路。真正的边界仍是城墙碰撞盒。</p>
 */

import * as THREE from 'three';
import { CITY_GEOMETRY } from './layout';

/**
 * 方形城壕参数（世界单位）。
 *
 * <p>外墙半宽 110、墙厚 3.2（外皮 111.6），内岸取 116：留 4.4 米岸地给马面
 * （外凸 4.5 米）落脚，角楼墩台外缘也正好压在这条岸线上。河宽 14 米
 * （内岸 116 → 外岸 130），水面 -1.0，河床切深 2.8。</p>
 */
export const MOAT = {
  innerBank: 116,
  outerBank: 130,
  waterY: -1.0,
  bedDepth: 2.8,
  /** 桥面宽：门洞 17 米 + 两侧各 1 米 */
  bridgeWidth: 19,
} as const;

/** 0..1 平滑阶跃（与 terrain.ts 同式，避免 moat ← terrain 的循环依赖） */
function smooth(x: number, a: number, b: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** 方形城壕的径向坐标：城墙是按 max(|x|,|z|) 建的，水濠必须同口径 */
export function moatRing(x: number, z: number): number {
  return Math.max(Math.abs(x), Math.abs(z));
}

/** 是否落在城壕水带内（含岸坡，不含水面以上的城内外地面） */
export function inMoatBand(x: number, z: number): boolean {
  const d = moatRing(x, z);
  return d > MOAT.innerBank && d < MOAT.outerBank;
}

/**
 * 地形开槽深度（≥ 0）。
 *
 * <p>内外岸各留 3 米岸坡，中间 6 米为平底河床；水面 -1.1 高于河床，
 * 水线自然落在岸坡上，不会出现「悬空水板」。</p>
 */
export function moatCarve(x: number, z: number): number {
  const d = moatRing(x, z);
  if (d <= MOAT.innerBank || d >= MOAT.outerBank) return 0;
  return (
    MOAT.bedDepth *
    smooth(d, MOAT.innerBank, MOAT.innerBank + 3) *
    (1 - smooth(d, MOAT.outerBank - 3, MOAT.outerBank))
  );
}

export interface MoatMaterials {
  /** 水面（半透明） */
  water: THREE.Material;
  /** 桥面 / 驳岸整石 */
  ashlar: THREE.Material;
  /** 桥栏 / 压顶 */
  stone: THREE.Material;
  /** 桥墩深色石 */
  stoneDark: THREE.Material;
  /** 灯柱顶 */
  gold: THREE.Material;
  /** 桥头灯笼 */
  lamp: THREE.Material;
}

export interface Moat {
  /** 半透明水面，单独挂场景（透明材质不参与静态合批） */
  water: THREE.Mesh;
  /** 驳岸与四座桥，交给 cityGroup 合批 */
  statics: THREE.Group;
}

/** 建护城河：水面 + 驳岸 + 四座正对城门的石桥。 */
export function createMoat(mats: MoatMaterials): Moat {
  const statics = new THREE.Group();
  statics.name = 'moat-statics';

  const water = new THREE.Mesh(makeWaterRing(), mats.water);
  water.name = 'moat-water';
  water.position.y = MOAT.waterY;
  water.receiveShadow = true;
  water.renderOrder = 1;

  const box = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    cast = true,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    statics.add(m);
    return m;
  };

  /* ---------------------------------------------------------------- 石驳岸 */
  /* 八段通长压岸（四边 × 内外岸），转角重叠不碍事；岸顶压在外墙脚外侧，
     正好遮住 3.8 米网格地形开槽的锯齿边。 */
  for (const edge of [MOAT.innerBank, MOAT.outerBank]) {
    box(0.8, 0.85, edge * 2, mats.ashlar, edge, -0.2, 0);
    box(0.8, 0.85, edge * 2, mats.ashlar, -edge, -0.2, 0);
    box(edge * 2 + 0.8, 0.85, 0.8, mats.ashlar, 0, -0.2, edge);
    box(edge * 2 + 0.8, 0.85, 0.8, mats.ashlar, 0, -0.2, -edge);
  }

  /* ---------------------------------------------------------------- 四座门桥 */
  const OUTER = CITY_GEOMETRY.outerWall;
  const gates = [
    { x: 0, z: OUTER, yaw: 0 },
    { x: 0, z: -OUTER, yaw: Math.PI },
    { x: OUTER, z: 0, yaw: Math.PI / 2 },
    { x: -OUTER, z: 0, yaw: -Math.PI / 2 },
  ];
  for (const gate of gates) {
    const bridge = buildBridge(mats);
    bridge.position.set(gate.x, 0, gate.z);
    bridge.rotation.y = gate.yaw;
    statics.add(bridge);
  }

  return { water, statics };
}

/** 方形环水面：外岸多铺 0.5 米，让水边藏进岸坡下面。 */
function makeWaterRing(): THREE.BufferGeometry {
  const inner = MOAT.innerBank - 0.5;
  const outer = MOAT.outerBank + 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-outer, -outer);
  shape.lineTo(outer, -outer);
  shape.lineTo(outer, outer);
  shape.lineTo(-outer, outer);
  shape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-inner, -inner);
  hole.lineTo(-inner, inner);
  hole.lineTo(inner, inner);
  hole.lineTo(inner, -inner);
  hole.closePath();
  shape.holes.push(hole);
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** 一座单跨石桥（局部 +z 朝城外：桥面从 z=1.5 铺到 20.5）。 */
function buildBridge(mats: MoatMaterials): THREE.Group {
  const g = new THREE.Group();
  const W = MOAT.bridgeWidth;
  const L = 19;
  const CZ = 1.5 + L / 2;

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

  // 桥面：略高于地面，与门洞门槛顺接
  box(W, 0.45, L, mats.ashlar, 0, -0.02, CZ);
  // 两侧压边石
  for (const sx of [-1, 1]) {
    box(0.36, 0.28, L, mats.stone, sx * (W / 2 - 0.18), 0.3, CZ);
  }
  // 栏板柱 + 扶手
  for (const sx of [-1, 1]) {
    for (let i = 0; i <= 6; i++) {
      const z = 2.2 + (i * 17.6) / 6;
      box(0.22, 1.0, 0.22, mats.stone, sx * (W / 2 - 0.18), 0.76, z);
    }
    box(0.16, 0.16, L - 1.2, mats.stoneDark, sx * (W / 2 - 0.18), 1.2, CZ);
  }
  // 桥墩：两处落在水里的石墩
  for (const pz of [8, 16]) {
    box(2.6, 2.9, 1.0, mats.stoneDark, 0, -1.55, pz);
  }
  // 桥头灯：内外两岸各一对
  for (const pz of [2.0, 20.0]) {
    for (const sx of [-1, 1]) {
      const x = sx * (W / 2 + 0.75);
      mesh(new THREE.CylinderGeometry(0.055, 0.075, 2.6, 8), mats.stone, x, 1.3, pz);
      mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.34, 10), mats.lamp, x, 2.62, pz, false);
      mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 10), mats.gold, x, 2.82, pz, false);
      mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 10), mats.gold, x, 2.42, pz, false);
    }
  }
  return g;
}

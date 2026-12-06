/**
 * 观星台露天星象台（P3.6）：浑天仪已经在台前，这里补一座能登上去看天的石台。
 *
 * <p>观星台殿前 10 米处已有 S7/T7.7 的浑天仪（{@code orrery.ts}），但它演的是
 * 「孪生场景的星标」，不是天空本身。玩家走到观星台，除了看屏风与仪器，还需要
 * 一个「夜里抬头能看见星象」的地方。本模块在殿侧空地支起一座 0.55 米高的石台：
 * 三面石栏、南面三级踏跺、台心一张刻着同心圆与北极星的星图石案，台上空悬一片
 * 缓慢旋转的星点。星点白天不显、入夜渐亮，走远则淡出。</p>
 *
 * <p>放在殿的 <b>+z 侧</b>（世界 +z，与浑天仪、屏风所在一侧相反），径向 7.6 米、
 * 切向 7.2 米：避开 3.2 米宽的接驳路、入口门灯与浑天仪，同时仍落在外城四区
 * 给观象区铺的地块内。坐标约定与 {@code outer-decor.ts} 一致：局部原点在殿中心，
 * +z 朝城心；本组按殿位姿整体摆放，静态件随外城装饰组合批，只有星点是动态件。</p>
 */

import * as THREE from 'three';
import { PALACES } from './layout';

export interface ObservatoryMaterials {
  /** 台身与星图石板 */
  stone: THREE.Material;
  /** 台面压边、栏柱与踏跺 */
  stoneDark: THREE.Material;
  /** 栏杆与灯柱 */
  wood: THREE.Material;
  /** 星图刻线与灯顶 */
  gold: THREE.Material;
}

export interface ObservatoryOptions {
  /**
   * 星点数量：低画质可减半。
   * 默认 96 颗；少于 12 颗时按 12 颗算，避免台上空得像没做。
   */
  starCount?: number;
}

export interface Observatory {
  /** 石台、栏杆、踏跺、星图石案与灯柱：交给外城装饰组合批 */
  statics: THREE.Group;
  /** 星点：动态材质，单独挂场景 */
  dynamic: THREE.Group;
  /** 每帧推进；night 为 0 时白天不显星。返回本次是否「刚入夜显星」。 */
  update(dt: number, x: number, z: number, night?: number): boolean;
  /** 当前星点亮度 0..1（e2e 读状态用） */
  intensity(): number;
  /** 实际星点数（低画质会减半） */
  starCount(): number;
}

/** 星象台相对观星台的布局（米）：与 {@code shadowPlayPose} 同一套切向/径向口径 */
export const OBSERVATORY_LAYOUT = {
  radial: 7.6,
  /** 切向取负：落在殿的 +z 侧，避开浑天仪与屏风所在的 -z 侧 */
  tangential: -7.2,
  half: 2.3,
  platformH: 0.55,
  /** 星点半球半径 */
  starRadius: 4.6,
  /** 星点半球球心离地高度 */
  starCenterY: 2.4,
} as const;

/** 星点开始显亮的距离（米） */
const STAR_NEAR = 14;
/** 星点完全淡出的距离（米） */
const STAR_FAR = 30;

/**
 * 距离 → 星点可见度：14 米内满、30 米外灭，中间线性。
 *
 * @param dist 玩家到星象台中心的水平距离（米）
 * @returns 0..1
 */
export function starDistanceFactor(dist: number): number {
  if (dist <= STAR_NEAR) return 1;
  if (dist >= STAR_FAR) return 0;
  return 1 - (dist - STAR_NEAR) / (STAR_FAR - STAR_NEAR);
}

/**
 * 星点可见度 = 夜色 × 距离。夜色由 {@code gateNightFactor(sunY)} 给出，
 * 与门灯、影戏同一口径，阴天/季节变化时跟着实际光照走。
 *
 * @param night 夜色 0..1
 * @param dist 玩家到星象台中心的水平距离（米）
 * @returns 0..1
 */
export function starVisibility(night: number, dist: number): number {
  const n = Math.min(1, Math.max(0, night));
  return n * starDistanceFactor(dist);
}

/**
 * 星象台世界位姿：从观星台殿心沿正面法线径向偏移，再沿右法线切向偏移。
 *
 * @returns 世界 x/z 与朝向（局部 +z 朝城心）
 */
export function observatoryPose(): { x: number; z: number; yaw: number } {
  const palace = PALACES.find((item) => item.nodeKey === 'guanxing-stage');
  if (!palace) {
    // 布局缺项时不建台，交给调用方按零尺寸处理
    return { x: 0, z: 0, yaw: 0 };
  }
  const frontX = Math.sin(palace.yaw);
  const frontZ = Math.cos(palace.yaw);
  const lateralX = Math.cos(palace.yaw);
  const lateralZ = -Math.sin(palace.yaw);
  return {
    x: palace.x + frontX * OBSERVATORY_LAYOUT.radial + lateralX * OBSERVATORY_LAYOUT.tangential,
    z: palace.z + frontZ * OBSERVATORY_LAYOUT.radial + lateralZ * OBSERVATORY_LAYOUT.tangential,
    yaw: palace.yaw,
  };
}

/**
 * 确定性伪随机（mulberry32）：星点位置每次建城一致，方便回看与单测。
 *
 * @param seed 种子
 * @returns 0..1 的随机数发生器
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 建一座露天星象台。
 *
 * @param mats 由城市注入的材质
 * @param opts 星点数等选项
 * @returns 星象台句柄
 */
export function createObservatory(
  mats: ObservatoryMaterials,
  opts: ObservatoryOptions = {},
): Observatory {
  const pose = observatoryPose();
  const statics = new THREE.Group();
  statics.name = 'observatory-statics';
  const dynamic = new THREE.Group();
  dynamic.name = 'observatory-dynamic';
  dynamic.position.set(pose.x, 0, pose.z);
  dynamic.rotation.y = pose.yaw;

  const { half, platformH } = OBSERVATORY_LAYOUT;

  const addStatic = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rotationY = 0,
    castShadow = true,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotationY;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    statics.add(mesh);
    return mesh;
  };
  const box = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    castShadow = true,
  ): THREE.Mesh => addStatic(new THREE.BoxGeometry(w, h, d), mat, x, y, z, 0, castShadow);

  /* ---------------------------------------------------------------- 台身与台面 */
  box(half * 2, platformH, half * 2, mats.stone, 0, platformH / 2, 0);
  // 台面压边：比台身略大一圈，远处能看出这是一座台而不是一块石头
  box(half * 2 + 0.16, 0.07, half * 2 + 0.16, mats.stoneDark, 0, platformH + 0.035, 0, false);

  /* ---------------------------------------------------------------- 三面石栏 */
  /* 南面（+z，踏跺所在）留空，玩家从接驳路一侧登台。 */
  const postH = 0.9;
  const railY = [platformH + 0.42, platformH + 0.78];
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      const z = -half + (half * 2 * i) / 2;
      box(0.16, postH, 0.16, mats.stoneDark, sx * half, platformH + postH / 2, z);
    }
    for (const y of railY) {
      box(0.08, 0.08, half * 2, mats.wood, sx * half, y, 0);
    }
  }
  for (let i = 0; i < 3; i += 1) {
    const x = -half + (half * 2 * i) / 2;
    box(0.16, postH, 0.16, mats.stoneDark, x, platformH + postH / 2, -half);
  }
  for (const y of railY) {
    box(half * 2, 0.08, 0.08, mats.wood, 0, y, -half);
  }

  /* ---------------------------------------------------------------- 三级踏跺 */
  const stepCount = 3;
  const stepDepth = 0.36;
  const stepW = 2.0;
  for (let i = 0; i < stepCount; i += 1) {
    const h = (platformH * (stepCount - i)) / stepCount;
    box(stepW, h, stepDepth, mats.stoneDark, 0, h / 2, half + stepDepth * (i + 0.5), false);
  }

  /* ---------------------------------------------------------------- 星图石案 */
  /* 台心偏后一张矮石案，案面刻两圈星图与一颗北极星；夜里星点亮起时，案上也有回应。 */
  const tableY = platformH + 0.07;
  box(0.52, 0.56, 0.52, mats.stoneDark, -0.75, tableY + 0.28, -0.8);
  box(1.5, 0.12, 1.0, mats.stone, -0.75, tableY + 0.62, -0.8);
  const ringGeo = (inner: number, outer: number) => new THREE.RingGeometry(inner, outer, 28);
  for (const [inner, outer] of [
    [0.26, 0.31],
    [0.42, 0.45],
  ]) {
    const ring = addStatic(ringGeo(inner, outer), mats.gold, -0.75, tableY + 0.685, -0.8, 0, false);
    ring.rotation.x = -Math.PI / 2;
  }
  const northStar = addStatic(
    new THREE.SphereGeometry(0.07, 10, 8),
    mats.gold,
    -0.75,
    tableY + 0.71,
    -0.8,
    0,
    false,
  );
  northStar.castShadow = false;

  /* ---------------------------------------------------------------- 台角灯柱 */
  /* 只做造型，光靠星点；两根灯柱把台的边界在夜里勾出来。 */
  for (const sx of [-1, 1]) {
    const lx = sx * (half - 0.28);
    const lz = half - 0.28;
    box(0.14, 1.5, 0.14, mats.wood, lx, platformH + 0.75, lz);
    box(0.3, 0.36, 0.3, mats.gold, lx, platformH + 1.64, lz, false);
  }

  /* ---------------------------------------------------------------- 星点 */
  const count = Math.max(12, Math.round(opts.starCount ?? 96));
  const rand = mulberry32(0x5eed);
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const elevation = 0.22 + rand() * 1.13;
    const azimuth = rand() * Math.PI * 2;
    const radius = OBSERVATORY_LAYOUT.starRadius * (0.9 + rand() * 0.1);
    const horizontal = radius * Math.cos(elevation);
    positions[i * 3] = Math.cos(azimuth) * horizontal;
    positions[i * 3 + 1] = OBSERVATORY_LAYOUT.starCenterY + radius * Math.sin(elevation);
    positions[i * 3 + 2] = Math.sin(azimuth) * horizontal;
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const starMaterial = new THREE.PointsMaterial({
    color: 0xdfe8ff,
    size: 0.17,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    fog: false,
  });
  const stars = new THREE.Points(starGeometry, starMaterial);
  stars.name = 'observatory-stars';
  stars.visible = false;
  const sky = new THREE.Group();
  sky.name = 'observatory-sky';
  sky.add(stars);
  dynamic.add(sky);

  let level = 0;
  let announced = false;

  return {
    statics,
    dynamic,
    intensity: () => level,
    starCount: () => count,
    update(dt, x, z, night = 1) {
      // 夜空缓转：星点绕台心慢慢移，证明这不是一张贴图
      sky.rotation.y = (sky.rotation.y + dt * 0.03) % (Math.PI * 2);

      const dist = Math.hypot(pose.x - x, pose.z - z);
      const target = starVisibility(night, dist);
      const k = 1 - Math.exp(-dt * (target > level ? 1.6 : 0.9));
      level += (target - level) * k;
      starMaterial.opacity = level * 0.92;
      stars.visible = level > 0.01;

      // 亮度过半记为「星象显了」；走远或天亮后复位，下次入夜还能再提示
      if (!announced && level > 0.5) {
        announced = true;
        return true;
      }
      if (announced && level < 0.1) {
        announced = false;
      }
      return false;
    },
  };
}

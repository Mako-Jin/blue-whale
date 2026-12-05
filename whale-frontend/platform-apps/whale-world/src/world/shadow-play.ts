/**
 * 影戏院：影壁前的露天影戏台。
 *
 * <p>乐坊已经有了能坐下听曲的戏台，影戏院这边补一块能「放映」的幕布：
 * 木框白幕、幕后一盏灯、幕前两个剪影戏人，外加三排长凳。走近时幕布亮起、
 * 戏人来回走动；走远熄灯。剪影是真实的几何体（平面拼成的头/身/臂），
 * 不是贴图，所以不依赖 Canvas，也能在 node 单测里验算位置。</p>
 *
 * <p>放在影戏院入口石切向偏移 7 米、径向偏移 3 米处：避开接驳路（半宽 1.6）、
 * 指路牌与入口门灯。幕面朝城心，长凳在幕前，观众坐下时面向殿身方向看戏。</p>
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALACES } from './layout';

export interface ShadowPlayMaterials {
  /** 幕布木框与长凳 */
  wood: THREE.Material;
  /** 长凳腿 */
  woodDark: THREE.Material;
  /** 幕布（亮的底色由动态材质接管，这里只给暗态色） */
  screenDim: number;
  /** 幕布亮态色 */
  screenLit: number;
  /** 剪影 */
  silhouette: THREE.Material;
}

export interface ShadowPlay {
  /** 木框与长凳：交给外城装饰组合批 */
  statics: THREE.Group;
  /** 幕布与两个剪影：动态，单独挂场景 */
  dynamic: THREE.Group;
  /** 每帧推进；night 为 0 时白天不点灯。返回本次是否「刚开演」（供提示只弹一次）。 */
  update(dt: number, x: number, z: number, night?: number): boolean;
  /** 当前亮度 0..1（e2e 读状态用） */
  intensity(): number;
}

/** 影戏台相对入口石的布局（米） */
export const SHADOW_PLAY_LAYOUT = {
  tangential: 7,
  radial: 3,
  screenHalfW: 2.4,
  screenH: 1.7,
  benchRows: 3,
} as const;

const NEAR = 10;
const FAR = 22;

/** 距离 → 目标亮度：10 米内满亮，22 米外全灭。 */
export function shadowPlayIntensity(dist: number): number {
  if (dist <= NEAR) return 1;
  if (dist >= FAR) return 0;
  return 1 - (dist - NEAR) / (FAR - NEAR);
}

/** 影戏台世界位姿：从影戏院入口石切向/径向偏移，幕面朝城心。 */
export function shadowPlayPose(): { x: number; z: number; yaw: number } {
  const p = PALACES.find((item) => item.nodeKey === 'yingxi-stage');
  if (!p) {
    // 布局缺项时不建影戏台，交给调用方按零尺寸处理
    return { x: 0, z: 0, yaw: 0 };
  }
  const r = Math.hypot(p.portal.x, p.portal.z) || 1;
  const dirX = p.portal.x / r;
  const dirZ = p.portal.z / r;
  const x = p.portal.x + -dirZ * SHADOW_PLAY_LAYOUT.tangential + dirX * SHADOW_PLAY_LAYOUT.radial;
  const z = p.portal.z + dirX * SHADOW_PLAY_LAYOUT.tangential + dirZ * SHADOW_PLAY_LAYOUT.radial;
  // 局部 +z 朝城心
  const yaw = Math.atan2(-x, -z);
  return { x, z, yaw };
}

/** 一个剪影戏人：头、身、两臂拼成一块平面前朝 +z。 */
function figureGeometry(): THREE.BufferGeometry | null {
  const parts: THREE.BufferGeometry[] = [
    new THREE.CircleGeometry(0.17, 12).translate(0, 0.82, 0),
    new THREE.PlaneGeometry(0.34, 0.66).translate(0, 0.42, 0),
    new THREE.PlaneGeometry(0.09, 0.5).rotateZ(0.55).translate(-0.24, 0.46, 0),
    new THREE.PlaneGeometry(0.09, 0.5).rotateZ(-0.55).translate(0.24, 0.46, 0),
    new THREE.PlaneGeometry(0.1, 0.34).translate(-0.07, 0.17, 0),
    new THREE.PlaneGeometry(0.1, 0.34).translate(0.07, 0.17, 0),
  ];
  return mergeGeometries(parts, false);
}

export function createShadowPlay(mats: ShadowPlayMaterials): ShadowPlay {
  const pose = shadowPlayPose();
  const statics = new THREE.Group();
  statics.name = 'shadow-play-statics';
  const dynamic = new THREE.Group();
  dynamic.name = 'shadow-play-dynamic';
  dynamic.position.set(pose.x, 0, pose.z);
  dynamic.rotation.y = pose.yaw;

  const { screenHalfW, screenH, benchRows } = SHADOW_PLAY_LAYOUT;

  const addStatic = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rotationY = 0,
  ): void => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotationY;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    statics.add(mesh);
  };

  // 木框：两根立柱 + 上下横梁（与动态组同一坐标系）
  for (const side of [-1, 1]) {
    addStatic(
      new THREE.BoxGeometry(0.16, screenH + 0.5, 0.16),
      mats.wood,
      pose.x + Math.cos(pose.yaw) * side * (screenHalfW + 0.12),
      (screenH + 0.5) / 2,
      pose.z - Math.sin(pose.yaw) * side * (screenHalfW + 0.12),
    );
  }
  for (const y of [screenH + 0.42, 0.12]) {
    addStatic(
      new THREE.BoxGeometry(screenHalfW * 2 + 0.4, 0.12, 0.14),
      mats.wood,
      pose.x,
      y,
      pose.z,
      pose.yaw,
    );
  }

  // 长凳：三排，向城心方向后退，凳面朝幕
  for (let row = 0; row < benchRows; row += 1) {
    const back = 2.4 + row * 1.3;
    const z = pose.z + Math.cos(pose.yaw) * back;
    const x = pose.x + Math.sin(pose.yaw) * back;
    addStatic(new THREE.BoxGeometry(2.6, 0.1, 0.42), mats.wood, x, 0.46, z, pose.yaw);
    for (const side of [-1, 1]) {
      const lx = x + Math.cos(pose.yaw) * side * 1.05;
      const lz = z - Math.sin(pose.yaw) * side * 1.05;
      addStatic(new THREE.BoxGeometry(0.1, 0.44, 0.36), mats.woodDark, lx, 0.22, lz);
    }
  }

  // 幕布：亮暗由动态材质控制
  const screenMat = new THREE.MeshBasicMaterial({ color: mats.screenDim, toneMapped: false });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(screenHalfW * 2, screenH), screenMat);
  screen.position.set(0, screenH / 2 + 0.16, 0);
  dynamic.add(screen);

  // 两个剪影：幕前几厘米，避免与幕面共面闪烁
  const figGeo = figureGeometry();
  const actors: THREE.Mesh[] = [];
  if (figGeo) {
    for (let i = 0; i < 2; i += 1) {
      const actor = new THREE.Mesh(figGeo, mats.silhouette);
      actor.position.set(0, 0.16, 0.06);
      actor.scale.setScalar(i === 0 ? 1 : 0.86);
      dynamic.add(actor);
      actors.push(actor);
    }
  }

  const dim = new THREE.Color(mats.screenDim);
  const lit = new THREE.Color(mats.screenLit);
  let level = 0;
  let clock = 0;
  let announced = false;

  return {
    statics,
    dynamic,
    intensity: () => level,
    update(dt, x, z, night = 1) {
      clock += dt;
      const dist = Math.hypot(pose.x - x, pose.z - z);
      const target = shadowPlayIntensity(dist) * night;
      const k = 1 - Math.exp(-dt * (target > level ? 2.2 : 1.1));
      level += (target - level) * k;
      screenMat.color.copy(dim).lerp(lit, level);

      // 两个戏人：左右走位、轻微起伏；亮度越低动得越慢
      const speed = level > 0.02 ? 1 : 0.15;
      actors.forEach((actor, i) => {
        const phase = clock * speed + i * 2.4;
        actor.position.x = Math.sin(phase * 0.9) * (screenHalfW - 0.8) * (i === 0 ? 1 : -1);
        actor.position.y = 0.16 + Math.abs(Math.sin(phase * 1.8)) * 0.06;
        actor.rotation.z = Math.sin(phase * 1.8) * 0.07;
      });

      // 亮度过半记为「开演」；走远熄灯后复位，下次再来还能再提示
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

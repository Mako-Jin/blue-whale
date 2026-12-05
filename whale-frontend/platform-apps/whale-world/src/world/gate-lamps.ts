/**
 * 外城九处门灯：走到入口附近就亮，夜里从环路望过去能看到九处入口。
 *
 * <p>灯杆、石座、灯顶描金是静态件，随外城装饰组合批；只有 18 个灯头
 * （每处一对）共用一块动态材质并合并成一张网格，挂在场景上单独更新——
 * 已经合批的静态几何是改不动颜色的，这是和戏台灯柱同一套做法。</p>
 *
 * <p>亮度按到最近一处入口的距离驱动：6 米内满亮，16 米外全灭。</p>
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DISTRICTS, PALACES } from './layout';

export interface GateLampMaterials {
  stone: THREE.Material;
  wood: THREE.Material;
  gold: THREE.Material;
  /** 暗灯色 */
  dimColor: number;
  /** 亮灯色 */
  litColor: number;
}

export interface GateLamps {
  /** 静态灯杆与石座：交给外城装饰组合批 */
  statics: THREE.Group;
  /** 18 个灯头：动态材质，单独挂场景 */
  glow: THREE.Group;
  /** 每帧推进；night 为 0 时白天完全不点灯，缺省 1 便于单测 */
  update(dt: number, x: number, z: number, night?: number): void;
  /** 当前亮度 0..1（e2e 读状态用） */
  intensity(): number;
}

const NEAR = 6;
const FAR = 16;

/** 距离 → 目标亮度：6 米内满亮，16 米外全灭。 */
export function gateLampIntensity(dist: number): number {
  if (dist <= NEAR) return 1;
  if (dist >= FAR) return 0;
  return 1 - (dist - NEAR) / (FAR - NEAR);
}

/**
 * 日落系数：太阳高度 0.12 以上全灭，-0.18 以下全亮，中间平滑。
 * 用高度角而不是钟点，阴天/季节变化时也能跟上实际光照。
 */
export function gateNightFactor(sunY: number): number {
  const v = (0.12 - sunY) / 0.3;
  return Math.min(1, Math.max(0, v));
}

/** 九处外城入口（与接驳路、入口氛围件同一批建筑） */
function outerPalaces() {
  const inner = new Set(DISTRICTS.map((d) => d.nodeKey));
  return PALACES.filter((p) => !inner.has(p.nodeKey));
}

export function createGateLamps(mats: GateLampMaterials): GateLamps {
  const statics = new THREE.Group();
  statics.name = 'outer-gate-lamps';
  const glow = new THREE.Group();
  glow.name = 'outer-gate-lamps-glow';

  const spots: Array<{ x: number; z: number }> = [];
  const headGeos: THREE.BufferGeometry[] = [];

  for (const p of outerPalaces()) {
    // 入口石到城心的径向：灯立在入口石两侧、稍微靠外
    const r = Math.hypot(p.portal.x, p.portal.z) || 1;
    const dirX = p.portal.x / r;
    const dirZ = p.portal.z / r;
    const perpX = -dirZ;
    const perpZ = dirX;

    for (const side of [-1, 1]) {
      const x = p.portal.x + perpX * 2.2 * side + dirX * 0.8;
      const z = p.portal.z + perpZ * 2.2 * side + dirZ * 0.8;
      spots.push({ x, z });

      const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.5), mats.stone);
      base.position.set(x, 0.15, z);
      base.receiveShadow = true;
      statics.add(base);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 2.3, 7), mats.wood);
      pole.position.set(x, 1.4, z);
      pole.castShadow = true;
      statics.add(pole);

      for (const y of [2.42, 2.86]) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 10), mats.gold);
        cap.position.set(x, y, z);
        statics.add(cap);
      }

      // 灯头合并成一张网格：18 个同材质圆柱不各占一次 draw call
      const head = new THREE.CylinderGeometry(0.21, 0.21, 0.36, 10);
      head.translate(x, 2.64, z);
      headGeos.push(head);
    }
  }

  const lampMat = new THREE.MeshBasicMaterial({ color: mats.dimColor });
  const merged = mergeGeometries(headGeos, false);
  if (merged) {
    glow.add(new THREE.Mesh(merged, lampMat));
  }

  const dim = new THREE.Color(mats.dimColor);
  const lit = new THREE.Color(mats.litColor);
  let level = 0;

  return {
    statics,
    glow,
    intensity: () => level,
    update(dt, x, z, night = 1) {
      let nearest = Infinity;
      for (const s of spots) {
        const d = Math.hypot(s.x - x, s.z - z);
        if (d < nearest) nearest = d;
      }
      const target = gateLampIntensity(nearest) * night;
      const k = 1 - Math.exp(-dt * (target > level ? 2.0 : 1.2));
      level += (target - level) * k;
      lampMat.color.copy(dim).lerp(lit, level);
    },
  };
}

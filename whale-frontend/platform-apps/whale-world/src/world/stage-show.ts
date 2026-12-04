/**
 * 乐坊戏台的「开演」状态：玩家坐进看台，台口灯笼亮起，琴音也在这里最响。
 *
 * <p>戏台本身是静态合批的（{@code yuefang-stage.ts}），合批后就不能再单独改
 * 某盏灯。所以这里单独放四根看台灯柱，走一条不进合批的动画材质：玩家离台
 * 8 米内灯光到最亮，20 米外全灭，中间线性过渡；第一次亮过 55% 时返回一个
 * 边沿，调用方拿它弹一次「开演」提示。</p>
 *
 * <p>琴音的声源也改到戏台（{@code city.ts} 里用 {@link YUEFANG_STAGE} 算距离），
 * 这样坐在看台上听到的最响，而不是站在乐坊殿后听得最响。</p>
 */

import * as THREE from 'three';
import { YUEFANG_STAGE } from './yuefang-stage';

export interface StageShowMaterials {
  /** 灯柱木杆 */
  wood: THREE.Material;
  /** 灯顶描金 */
  gold: THREE.Material;
  /** 未开演时的暗灯色 */
  dimColor: number;
  /** 开演时的暖灯色 */
  litColor: number;
}

export interface StageShow {
  /** 四根看台灯柱（动态材质，不能进静态合批） */
  group: THREE.Group;
  /** 每帧推进；返回 true 表示这一帧刚到「开演」边沿（只该弹一次提示） */
  update(dt: number, x: number, z: number): boolean;
  /** 当前灯光强度 0..1（e2e 读状态用） */
  intensity(): number;
}

const NEAR = 8;
const FAR = 20;

/** 距离 → 灯光目标强度：8 米内满亮，20 米外全灭。 */
export function stageIntensity(dist: number): number {
  if (dist <= NEAR) return 1;
  if (dist >= FAR) return 0;
  return 1 - (dist - NEAR) / (FAR - NEAR);
}

export function createStageShow(mats: StageShowMaterials): StageShow {
  const group = new THREE.Group();
  group.name = 'stage-show';
  group.position.set(YUEFANG_STAGE.x, 0, YUEFANG_STAGE.z);
  group.rotation.y = YUEFANG_STAGE.yaw;

  const lampMat = new THREE.MeshBasicMaterial({ color: mats.dimColor });
  const dim = new THREE.Color(mats.dimColor);
  const lit = new THREE.Color(mats.litColor);

  // 看台四角：前两根贴着第一级看台外缘，后两根退到第三级外缘
  const spots: Array<[number, number]> = [
    [-9.4, 6.0],
    [9.4, 6.0],
    [-10.6, 9.0],
    [10.6, 9.0],
  ];
  for (const [x, z] of spots) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.6, 7), mats.wood);
    pole.position.set(x, 1.3, z);
    pole.castShadow = true;
    group.add(pole);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.34, 10), lampMat);
    body.position.set(x, 2.72, z);
    group.add(body);
    for (const y of [2.5, 2.94]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 10), mats.gold);
      cap.position.set(x, y, z);
      group.add(cap);
    }
  }

  let level = 0;
  let announced = false;

  return {
    group,
    intensity: () => level,
    update(dt: number, x: number, z: number) {
      const dist = Math.hypot(YUEFANG_STAGE.x - x, YUEFANG_STAGE.z - z);
      const target = stageIntensity(dist);
      // 亮起来比灭下去稍快：走近时"开演"要有反应，离开时慢慢收
      const k = 1 - Math.exp(-dt * (target > level ? 2.2 : 1.2));
      level += (target - level) * k;
      lampMat.color.copy(dim).lerp(lit, level);

      let edge = false;
      if (!announced && level > 0.55) {
        announced = true;
        edge = true;
      } else if (announced && level < 0.08) {
        announced = false;
      }
      return edge;
    },
  };
}

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PALACES } from './layout';
import {
  SHADOW_PLAY_LAYOUT,
  createShadowPlay,
  shadowPlayIntensity,
  shadowPlayPose,
  type ShadowPlayMaterials,
} from './shadow-play';

function mats(): ShadowPlayMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    wood: make(0x5d3a25),
    woodDark: make(0x3f2a1c),
    screenDim: 0x4a453c,
    screenLit: 0xfff2cf,
    silhouette: make(0x1c1611),
  };
}

describe('shadow-play 影戏台', () => {
  it('位置落在影戏院入口石外侧的空地上，半径在 80–92 米之间', () => {
    const pose = shadowPlayPose();
    const r = Math.hypot(pose.x, pose.z);
    expect(r).toBeGreaterThan(80);
    expect(r).toBeLessThan(92);

    const p = PALACES.find((item) => item.nodeKey === 'yingxi-stage');
    expect(p).toBeDefined();
    const portalR = Math.hypot(p!.portal.x, p!.portal.z);
    // 切向 7 米 + 径向 3 米：与入口石的直线距离约 7.6 米
    const offset = Math.hypot(pose.x - p!.portal.x, pose.z - p!.portal.z);
    expect(offset).toBeGreaterThan(7);
    expect(offset).toBeLessThan(8.2);
    expect(portalR).toBeGreaterThan(0);
  });

  it('木框、三排长凳为静态件；幕布与两个剪影为动态件', () => {
    const play = createShadowPlay(mats());
    // 2 立柱 + 2 横梁 + 3 排 ×（凳面 + 2 腿）
    expect(play.statics.children).toHaveLength(2 + 2 + 3 * (1 + 2));
    expect(play.dynamic.children).toHaveLength(1 + 2);
  });

  it('距离驱动亮度：10 米内满、22 米外灭', () => {
    expect(shadowPlayIntensity(3)).toBe(1);
    expect(shadowPlayIntensity(16)).toBeCloseTo(0.5, 5);
    expect(shadowPlayIntensity(30)).toBe(0);
  });

  it('走近时幕布亮起、戏人左右走动且不越出幕宽', () => {
    const play = createShadowPlay(mats());
    const pose = shadowPlayPose();
    const screen = play.dynamic.children[0] as THREE.Mesh;
    const mat = screen.material as THREE.MeshBasicMaterial;

    for (let i = 0; i < 60; i += 1) play.update(0.1, pose.x, pose.z);
    expect(play.intensity()).toBeGreaterThan(0.9);
    expect(mat.color.getHex()).not.toBe(0x4a453c);

    const actors = play.dynamic.children.slice(1) as THREE.Mesh[];
    expect(actors).toHaveLength(2);
    for (const actor of actors) {
      expect(Math.abs(actor.position.x)).toBeLessThanOrEqual(SHADOW_PLAY_LAYOUT.screenHalfW);
      expect(Number.isFinite(actor.position.y)).toBe(true);
    }
    // 走位应真的在变
    const before = actors[0].position.x;
    play.update(0.4, pose.x, pose.z);
    expect(actors[0].position.x).not.toBe(before);
  });

  it('开演只提示一次，走远后再回来可再次触发', () => {
    const play = createShadowPlay(mats());
    const pose = shadowPlayPose();
    let starts = 0;
    for (let i = 0; i < 60; i += 1) {
      if (play.update(0.1, pose.x, pose.z)) starts += 1;
    }
    expect(starts).toBe(1);

    for (let i = 0; i < 200; i += 1) {
      if (play.update(0.1, 0, 0)) starts += 1;
    }
    expect(starts).toBe(1);

    for (let i = 0; i < 60; i += 1) {
      if (play.update(0.1, pose.x, pose.z)) starts += 1;
    }
    expect(starts).toBe(2);
  });

  it('白天站在台前也不点亮', () => {
    const play = createShadowPlay(mats());
    const pose = shadowPlayPose();
    for (let i = 0; i < 60; i += 1) play.update(0.1, pose.x, pose.z, 0);
    expect(play.intensity()).toBeLessThan(0.02);
  });

  it('静态件顶点有限', () => {
    const play = createShadowPlay(mats());
    for (const child of play.statics.children) {
      const mesh = child as THREE.Mesh;
      const pos = mesh.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i += 1) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
      }
    }
  });
});

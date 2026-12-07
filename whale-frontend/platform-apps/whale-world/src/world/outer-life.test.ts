import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { academyReadingSpot } from './academy';
import { mailboxSpot } from './post-station';
import { createOuterLife, type OuterLifeMaterials } from './outer-life';

function materials(): OuterLifeMaterials {
  const mk = () => new THREE.MeshBasicMaterial();
  return {
    stone: mk(),
    stoneDark: mk(),
    wood: mk(),
    woodDark: mk(),
    gold: mk(),
    red: mk(),
  };
}

function build() {
  const scene = new THREE.Scene();
  const outerDecorGroup = new THREE.Group();
  const handle = createOuterLife({ scene, outerDecorGroup, materials: materials() });
  return { scene, outerDecorGroup, handle };
}

describe('外城生活氛围件（P5.2 第十六片）', () => {
  it('三件静态件全进外城装饰组，灯会灯罩单独挂场景', () => {
    const { scene, outerDecorGroup, handle } = build();

    for (const statics of [
      handle.academy.statics,
      handle.postStation.statics,
      handle.lanternFair.statics,
    ]) {
      expect(statics.parent).toBe(outerDecorGroup);
    }

    // 灯罩是共享材质的动态件，合批后改不动颜色
    expect(handle.lanternFair.glow.parent).toBe(scene);
    expect(handle.lanternFair.glow.children.length).toBeGreaterThan(0);
  });

  it('交出的交互锚点与纯函数算出的点位一致', () => {
    const { handle } = build();
    expect(handle.academy.reading).toEqual(academyReadingSpot());
    expect(handle.postStation.mail).toEqual(mailboxSpot());
  });

  it('灯会 dispose 可释放且不影响返回句柄', () => {
    const { handle } = build();
    expect(() => handle.lanternFair.dispose()).not.toThrow();
    // 释放后句柄仍可读，调用方不必担心后续 tick 读到 undefined
    expect(handle.lanternFair.statics).toBeInstanceOf(THREE.Group);
  });
});

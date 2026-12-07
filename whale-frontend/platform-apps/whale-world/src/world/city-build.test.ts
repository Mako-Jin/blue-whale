import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createOuterBuild, type CityBuildMaterials } from './city-build';

function materials(): CityBuildMaterials {
  const mk = () => new THREE.MeshBasicMaterial();
  return {
    stone: mk(),
    stoneDark: mk(),
    wood: mk(),
    woodDark: mk(),
    gold: mk(),
    red: mk(),
    roof: mk(),
    lamp: mk(),
  };
}

function build(quality: 'low' | 'mid' = 'mid') {
  const scene = new THREE.Scene();
  const outerDecorGroup = new THREE.Group();
  let plaques = 0;
  const handle = createOuterBuild({
    scene,
    outerDecorGroup,
    quality,
    materials: materials(),
    plaqueTexture: () => {
      plaques += 1;
      return new THREE.Texture();
    },
  });
  return { scene, outerDecorGroup, handle, plaques };
}

describe('外城装饰装配（P5.2 第十五片）', () => {
  it('静态件全部进外城装饰组，动态件单独挂场景', () => {
    const { scene, outerDecorGroup, handle } = build();

    // 接驳路 + 门灯 / 影戏 / 观星 / 茶楼 共 5 组静态件
    expect(outerDecorGroup.children).toHaveLength(5);

    for (const statics of [
      handle.gateLamps.statics,
      handle.shadowPlay.statics,
      handle.observatory.statics,
      handle.teaHouse.statics,
    ]) {
      expect(statics.parent).toBe(outerDecorGroup);
    }

    // 灯头 / 幕布剪影 / 星点：动态材质，必须挂在场景根上才改得动颜色
    for (const dynamic of [
      handle.gateLamps.glow,
      handle.shadowPlay.dynamic,
      handle.observatory.dynamic,
    ]) {
      expect(dynamic.parent).toBe(scene);
    }
  });

  it('接驳路给九处外城入口各立一块指路牌', () => {
    const { plaques } = build();
    expect(plaques).toBe(9);
  });

  it('茶楼交出可上二层的碰撞带', () => {
    const { handle } = build();
    expect(handle.teaHouse.blockers.length).toBeGreaterThan(0);
    // 至少一条碰撞带只在二层生效（露台栏杆），否则一层茶座会被拦
    expect(handle.teaHouse.blockers.some((b) => (b.yMin ?? 0) > 1)).toBe(true);
  });

  it('low 档星点减半，其余结构不变', () => {
    const low = build('low');
    const rich = build('mid');
    expect(low.handle.observatory.starCount()).toBe(48);
    expect(rich.handle.observatory.starCount()).toBe(96);
    expect(low.outerDecorGroup.children.length).toBe(rich.outerDecorGroup.children.length);
    expect(low.scene.children.length).toBe(rich.scene.children.length);
  });
});

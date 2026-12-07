import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createDistrictWalls, type DistrictWallMaterials } from './district-wall';
import { DISTRICTS, DISTRICT_WALL } from './layout';

function materials(): DistrictWallMaterials {
  const mk = () => new THREE.MeshBasicMaterial();
  return {
    wall: mk(),
    wallDark: mk(),
    stone: mk(),
    wood: mk(),
    woodDark: mk(),
    red: mk(),
    gold: mk(),
    lamp: mk(),
    leaf: mk(),
  };
}

function build(detail = true) {
  let plaques = 0;
  const group = createDistrictWalls({
    box: (w, h, d, mat, cast = true) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.castShadow = cast;
      return m;
    },
    plaqueTexture: () => {
      plaques += 1;
      return new THREE.Texture();
    },
    materials: materials(),
    detail,
  });
  return { group, plaques };
}

describe('坊墙与坊门（P5.2 第十四片）', () => {
  it('十二坊各一个子组，位姿与 DISTRICTS 一致', () => {
    const { group, plaques } = build();
    expect(group.children).toHaveLength(DISTRICTS.length);
    expect(plaques).toBe(DISTRICTS.length);

    group.children.forEach((g, i) => {
      expect(g.position.x).toBeCloseTo(DISTRICTS[i].x, 6);
      expect(g.position.z).toBeCloseTo(DISTRICTS[i].z, 6);
      expect(g.rotation.y).toBeCloseTo(DISTRICTS[i].yaw, 6);
      // 坊门匾额：每个子组正好一块
      const signs = g.children.filter(
        (c) => (c as THREE.Mesh).geometry?.type === 'PlaneGeometry',
      );
      expect(signs).toHaveLength(1);
      expect((signs[0] as THREE.Mesh).position.y).toBeCloseTo(5.85, 6);
    });
  });

  it('每坊 5 段墙 + 5 道压顶 + 2 根门柱 + 门楣，另有 4 组氛围件', () => {
    const { group } = build();
    for (const g of group.children) {
      const boxes = g.children.filter((c) => (c as THREE.Mesh).geometry?.type === 'BoxGeometry');
      // 5 段墙 + 5 道压顶 + 2 门柱 + 1 门楣
      expect(boxes).toHaveLength(13);

      const walls = boxes.filter(
        (c) => Math.abs((c as THREE.Mesh).position.y - DISTRICT_WALL.height / 2) < 1e-6,
      );
      expect(walls).toHaveLength(5);
      // 墙体都要投影；压顶不投影（薄檐，投影只添噪点）
      for (const w of walls) expect((w as THREE.Mesh).castShadow).toBe(true);

      const subGroups = g.children.filter((c) => (c as THREE.Group).isGroup);
      expect(subGroups).toHaveLength(4);
    }
  });

  it('low 档只跳街巷细部，组结构不变', () => {
    const low = build(false).group;
    const rich = build(true).group;
    expect(low.children.length).toBe(rich.children.length);
    expect(low.children[0].children.length).toBe(rich.children[0].children.length);
  });
});

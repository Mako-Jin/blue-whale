import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createCityPalaces, type PalaceBuildMaterials } from './city-palaces';
import { HALL_MODEL_FILES } from './city-assets';
import { DISTRICTS, MAIN_HALL, PALACES, SIDE_HALLS } from './layout';

function materials(): PalaceBuildMaterials {
  const mk = () => new THREE.MeshBasicMaterial();
  return {
    stone: mk(),
    gold: mk(),
    red: mk(),
    redDark: mk(),
    wood: mk(),
    lamp: mk(),
    wallDark: mk(),
    sideRoof: mk(),
    zoneEntertain: mk(),
    zoneCourier: mk(),
    zoneObserve: mk(),
    zoneAcademy: mk(),
  };
}

function build(detail = false) {
  const palaceGroup = new THREE.Group();
  const outerDecorGroup = new THREE.Group();
  const handle = createCityPalaces({
    palaceGroup,
    outerDecorGroup,
    box: (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat),
    material: (color, opts) =>
      new THREE.MeshStandardMaterial({ color, roughness: Number(opts.roughness ?? 1) }),
    plaqueTexture: () => new THREE.Texture(),
    materials: materials(),
    detail,
  });
  return { palaceGroup, outerDecorGroup, ...handle };
}

describe('宫殿放置（P5.2 第十三片）', () => {
  it('主殿在最前，随后 8 配殿 + 分级组 + 12 坊 + 9 外城殿', () => {
    const { palaceGroup } = build();
    expect(palaceGroup.children).toHaveLength(1 + SIDE_HALLS.length + 1 + PALACES.length);

    const main = palaceGroup.children[0];
    expect(main.position.x).toBeCloseTo(MAIN_HALL.x, 6);
    expect(main.position.z).toBeCloseTo(MAIN_HALL.z, 6);
    expect(main.rotation.y).toBeCloseTo(MAIN_HALL.yaw, 6);

    expect(palaceGroup.children[1 + SIDE_HALLS.length].name).toBe('royal-hall-ranks');
  });

  it('palaces 与 PALACES 同序同位姿，且都挂在 palaceGroup 上', () => {
    const { palaces, palaceGroup } = build();
    expect(palaces.map((p) => p.nodeKey)).toEqual(PALACES.map((p) => p.nodeKey));
    palaces.forEach((p, i) => {
      expect(p.x).toBe(PALACES[i].x);
      expect(p.group.position.x).toBeCloseTo(p.x, 6);
      expect(p.group.position.z).toBeCloseTo(p.z, 6);
      expect(p.group.rotation.y).toBeCloseTo(p.yaw, 6);
      expect(p.group.parent).toBe(palaceGroup);
    });
  });

  it('只有外城（无坊墙）九处补入口氛围件与四区地块', () => {
    const { outerDecorGroup } = build();
    const outerCount = PALACES.length - DISTRICTS.length;
    expect(outerDecorGroup.children).toHaveLength(outerCount);
    for (const decor of outerDecorGroup.children) {
      // 外城入口氛围件 + 外城四区地块各一组
      expect(decor.children).toHaveLength(2);
      expect(decor.rotation.y).toBeDefined();
    }
  });

  it('换模批次按 GLB 文件归并，条目数与注册表覆盖一致', () => {
    const { swapByUrl } = build();
    expect(swapByUrl.size).toBeGreaterThan(0);

    const files = new Set(Object.values(HALL_MODEL_FILES));
    let registered = 0;
    for (const [file, list] of swapByUrl) {
      expect(files.has(file)).toBe(true);
      expect(list.length).toBeGreaterThan(0);
      registered += list.length;
    }

    const covered = [MAIN_HALL, ...SIDE_HALLS, ...PALACES].filter(
      (p) => HALL_MODEL_FILES[p.nodeKey],
    ).length;
    expect(registered).toBe(covered);
  });

  it('low 档（detail=false）只跳过细部，组结构不变', () => {
    const low = build(false);
    const rich = build(true);
    expect(low.palaceGroup.children.length).toBe(rich.palaceGroup.children.length);
    expect(low.outerDecorGroup.children.length).toBe(rich.outerDecorGroup.children.length);
  });
});

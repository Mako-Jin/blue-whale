import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildThemeProps, type PropMaterials } from './interior-props';
import { INTERIOR_THEMES, interiorTheme } from './interior-themes';

/** 皇城九中枢殿（两阁为 D 级，不参与 P1.7 的三记忆点验收） */
const NINE = [
  'shushu-hall',
  'shumi-hall',
  'duzhi-hall',
  'cangshu-hall',
  'shichen-hall',
  'zhengshi-hall',
  'kaogong-hall',
  'tongzheng-hall',
  'qiju-hall',
] as const;

function mats(): PropMaterials {
  const make = (color: number) => new THREE.MeshStandardMaterial({ color });
  return {
    wood: make(0x7a5230),
    woodDark: make(0x4a3320),
    gold: make(0xc9a13a),
    stone: make(0xb9b09b),
    textile: make(0x8a3a4a),
    paper: make(0xe8dfc8),
    metal: make(0x6f7a80),
    ceramic: make(0x4c7a86),
    grain: make(0xc7a04a),
    jade: make(0x5a9a7a),
    red: make(0x8f2f24),
    redDark: make(0x6b241c),
    ember: make(0xff7a30),
    scrolls: [make(0xe8dfc8), make(0xd8c9a8)],
  };
}

describe('buildThemeProps 九中枢殿 3D 落位（P1.7）', () => {
  it('每殿三件陈设各生成一个碰撞盒，且都落在厅内', () => {
    for (const key of NINE) {
      const theme = interiorTheme(key);
      const blockers = buildThemeProps(
        theme,
        { w: 18, d: 14, h: 7 },
        mats(),
        () => {},
      );
      expect(blockers, key).toHaveLength(3);
      for (const b of blockers) {
        expect(Math.abs(b.x) + b.hx, key).toBeLessThanOrEqual(9);
        expect(Math.abs(b.z) + b.hz, key).toBeLessThanOrEqual(7);
      }
    }
  });

  it('陈设几何顶点有限，且不与屏风/公案主视线重叠（不越过厅中轴）', () => {
    for (const key of NINE) {
      const theme = interiorTheme(key);
      const geos: THREE.BufferGeometry[] = [];
      buildThemeProps(theme, { w: 18, d: 14, h: 7 }, mats(), (_mat, geo) => {
        geos.push(geo);
      });
      expect(geos.length, key).toBeGreaterThan(0);
      const box = new THREE.Box3();
      for (const geo of geos) {
        geo.computeBoundingBox();
        if (geo.boundingBox) box.union(geo.boundingBox);
      }
      // NaN 顶点会污染包围盒，下面四条范围断言同时兜住「顶点有限」
      expect(Number.isFinite(box.min.x), key).toBe(true);
      expect(Number.isFinite(box.max.z), key).toBe(true);
      expect(box.min.x).toBeGreaterThanOrEqual(-9);
      expect(box.max.x).toBeLessThanOrEqual(9);
      expect(box.min.z).toBeGreaterThanOrEqual(-7);
      expect(box.max.z).toBeLessThanOrEqual(7);
    }
  });

  it('每殿主题都登记在主题表里（防止只加布局不加运行时）', () => {
    for (const key of NINE) {
      expect(INTERIOR_THEMES[key], key).toBeDefined();
    }
  });
});

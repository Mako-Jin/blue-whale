/**
 * 材质工厂与全城材质表（P5.2 第四十八片）。
 *
 * <p>这批材质是整座城的底色，改一个数字全城变色、改错一处不报错只变丑——截图对比也
 * 未必看得出来。用例钉三件事：工厂默认值（与 three 出厂值不同，看漏会整体变"塑料"）、
 * **哪个档位挂几张贴图挂了谁**（low 档是软渲染 e2e 的必经路径）、以及盒体 UV 按米缩放
 * （不缩的话 40 米城墙与 2 米栏板会分到同一段砖纹）。</p>
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  createCityMaterials,
  makeBox,
  makeMaterial,
  CLASSIC_MATERIALS,
  type MaterialPalette,
  type MaterialTextures,
} from './city-materials';

const MATERIAL_KEYS = [
  'wall',
  'wallDark',
  'stone',
  'ashlar',
  'road',
  'red',
  'redDark',
  'gold',
  'wood',
  'woodDark',
  'leaf',
  'zoneEntertain',
  'zoneCourier',
  'zoneObserve',
  'zoneAcademy',
  'royalRoof',
  'sideRoof',
  'water',
  'lantern',
  'lanternGlow',
] as const;

/** 一次挂图记录：谁（brick/stone/plaster）被挂到了哪个材质上。 */
interface Applied {
  kind: 'brick' | 'stone' | 'plaster';
  mat: THREE.Material;
}

/** 贴图三件套替身：只记"哪个材质被挂了哪张图"，不碰 canvas。 */
function spies() {
  const applied: Applied[] = [];
  const textures: MaterialTextures = {
    brick: (mat) => applied.push({ kind: 'brick', mat }),
    stone: (mat) => applied.push({ kind: 'stone', mat }),
    plaster: (mat) => applied.push({ kind: 'plaster', mat }),
  };
  return { applied, textures };
}

/** 按 uuid 把材质翻回表里的键名，断言"挂了谁"时可读。 */
function keysOf(materials: ReturnType<typeof createCityMaterials>, applied: Applied[]): string[] {
  return applied.map((a) => {
    const hit = MATERIAL_KEYS.find((k) => (materials[k] as THREE.Material).uuid === a.mat.uuid);
    return `${a.kind}:${hit ?? '?'}`;
  });
}

describe('makeMaterial', () => {
  it('默认值：哑光石木口径，与 three 出厂值不同', () => {
    const mat = makeMaterial(0x8b8478);
    expect(mat.color.getHex()).toBe(0x8b8478);
    // three 出厂是 roughness=1 / metalness=0，这里刻意给 0.88 / 0.02
    expect(mat.roughness).toBe(0.88);
    expect(mat.metalness).toBe(0.02);
    expect(mat.emissive.getHex()).toBe(0x000000);
    expect(mat.emissiveIntensity).toBe(1);
    expect(mat.transparent).toBe(false);
    expect(mat.opacity).toBe(1);
    expect(mat.side).toBe(THREE.FrontSide);
    expect(mat.flatShading).toBe(false);
  });

  it('选项逐项透传（含 side / flat）', () => {
    const mat = makeMaterial(0xc9a13a, {
      roughness: 0.45,
      metalness: 0.55,
      emissive: 0x112233,
      emissiveIntensity: 2,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      flat: true,
    });
    expect(mat.roughness).toBe(0.45);
    expect(mat.metalness).toBe(0.55);
    expect(mat.emissive.getHex()).toBe(0x112233);
    expect(mat.emissiveIntensity).toBe(2);
    expect(mat.transparent).toBe(true);
    expect(mat.opacity).toBe(0.5);
    expect(mat.side).toBe(THREE.DoubleSide);
    expect(mat.flatShading).toBe(true);
  });
});

describe('createCityMaterials', () => {
  it('二十种材质齐全，键名与建城段一一对应', () => {
    const mats = createCityMaterials('mid', spies().textures);
    expect(Object.keys(mats).sort()).toEqual([...MATERIAL_KEYS].sort());
    for (const k of MATERIAL_KEYS) expect(mats[k]).toBeTruthy();
  });

  it('关键配色钉死：城墙灰 / 御道米 / 金瓦 / 水面半透', () => {
    const mats = createCityMaterials('mid', spies().textures);
    expect(mats.wall.color.getHex()).toBe(0x8b8478);
    expect(mats.road.color.getHex()).toBe(0x9a9384);
    expect(mats.royalRoof.color.getHex()).toBe(0x9c7426);
    expect(mats.sideRoof.color.getHex()).toBe(0x3c6b5a);
    // 水面：半透 + 低粗糙，跟石墙不是一套参数
    expect(mats.water.transparent).toBe(true);
    expect(mats.water.opacity).toBe(0.74);
    expect(mats.water.roughness).toBe(0.16);
  });

  it('灯笼是 Basic 材质（不吃光照），光晕叠加混合且不写深度', () => {
    const mats = createCityMaterials('mid', spies().textures);
    expect(mats.lantern).toBeInstanceOf(THREE.MeshBasicMaterial);
    expect(mats.lantern.color.getHex()).toBe(0xff5a3c);
    expect(mats.lantern.transparent).toBe(false);

    expect(mats.lanternGlow).toBeInstanceOf(THREE.MeshBasicMaterial);
    expect(mats.lanternGlow.transparent).toBe(true);
    expect(mats.lanternGlow.opacity).toBe(0.16);
    expect(mats.lanternGlow.blending).toBe(THREE.AdditiveBlending);
    // 不写深度：否则光晕会把自己与后面的灯柱挡掉
    expect(mats.lanternGlow.depthWrite).toBe(false);
  });

  it('mid / high 挂 5 张图，且挂的正是那五个材质', () => {
    const { applied, textures } = spies();
    const mats = createCityMaterials('mid', textures);
    // 顺序也钉住：先两个墙体、再石、再两个抹灰——将来有人漏掉 matWallDark 会立刻红
    expect(keysOf(mats, applied)).toEqual([
      'brick:wall',
      'brick:wallDark',
      'stone:stone',
      'plaster:red',
      'plaster:redDark',
    ]);
    // 御道必须留纯色：RingGeometry 的圆盘 UV 会把砖纹摊成放射状拉花
    expect(applied.some((a) => a.mat === mats.road)).toBe(false);
    // 整石、琉璃瓦、水面、灯笼同样不挂图
    for (const k of [
      'ashlar',
      'royalRoof',
      'sideRoof',
      'water',
      'lantern',
      'lanternGlow',
    ] as const) {
      expect(applied.some((a) => a.mat === mats[k])).toBe(false);
    }
  });

  it('low 档一张图都不挂（软渲染 e2e 的必经路径）', () => {
    const { applied, textures } = spies();
    createCityMaterials('low', textures);
    expect(applied).toEqual([]);
  });

  it('low 档只少图不少色：颜色与物理参数与 mid 完全一致', () => {
    const low = createCityMaterials('low', spies().textures);
    const mid = createCityMaterials('mid', spies().textures);
    for (const k of MATERIAL_KEYS) {
      const a = low[k] as THREE.MeshStandardMaterial;
      const b = mid[k] as THREE.MeshStandardMaterial;
      expect(a.color.getHex()).toBe(b.color.getHex());
      expect(a.roughness).toBe(b.roughness);
      expect(a.metalness).toBe(b.metalness);
    }
  });

  it('传入调色盘即全城换色：只改色，贴图与物理参数规则不变', () => {
    const neon: MaterialPalette = {
      ...CLASSIC_MATERIALS,
      wall: { ...CLASSIC_MATERIALS.wall, color: 0x2b3440 },
      lanternGlow: { ...CLASSIC_MATERIALS.lanternGlow, opacity: 0.22 },
    };
    const { applied, textures } = spies();
    const mats = createCityMaterials('mid', textures, neon);

    expect(mats.wall.color.getHex()).toBe(0x2b3440);
    expect(mats.wall.roughness).toBe(CLASSIC_MATERIALS.wall.roughness);
    expect(mats.lanternGlow.opacity).toBe(0.22);
    // 未在调色盘里改写的表项仍沿用古韵取值
    expect(mats.road.color.getHex()).toBe(CLASSIC_MATERIALS.road.color);
    // 贴图挂载规则不随主题变化：仍是那五个材质、low 档仍不挂
    expect(keysOf(mats, applied)).toEqual([
      'brick:wall',
      'brick:wallDark',
      'stone:stone',
      'plaster:red',
      'plaster:redDark',
    ]);
    expect(applied.some((a) => a.mat === mats.road)).toBe(false);
  });

  it('两次调用互不共享实例（改一城的材质不会串到另一城）', () => {
    const a = createCityMaterials('low', spies().textures);
    const b = createCityMaterials('low', spies().textures);
    expect(a.wall.uuid).not.toBe(b.wall.uuid);
  });
});

describe('makeBox', () => {
  it('默认投影并受影，尺寸就是世界米数', () => {
    const m = makeBox(8, 4, 2, new THREE.MeshBasicMaterial());
    expect(m).toBeInstanceOf(THREE.Mesh);
    expect(m.castShadow).toBe(true);
    expect(m.receiveShadow).toBe(true);
    const geo = m.geometry as THREE.BoxGeometry;
    expect(geo.parameters.width).toBe(8);
    expect(geo.parameters.height).toBe(4);
    expect(geo.parameters.depth).toBe(2);
  });

  it('cast=false 可关掉投影（地面铺装这类不需要）', () => {
    const m = makeBox(1, 1, 1, new THREE.MeshBasicMaterial(), false);
    expect(m.castShadow).toBe(false);
  });

  it('UV 按米缩放：+y 面横向是 w/4，纵向是 d/4（不是 0..1）', () => {
    const uv = (
      makeBox(8, 4, 2, new THREE.MeshBasicMaterial()).geometry as THREE.BufferGeometry
    ).getAttribute('uv');
    // 面序 +x,-x,+y,-y,+z,-z，每面 4 顶点；+y 面从下标 8 开始
    // TEX_METERS = 4：一张砖纹盖 4 米
    expect(uv.getX(9)).toBe(2); // 8 / 4
    expect(uv.getY(9)).toBe(0.5); // 2 / 4
  });
});

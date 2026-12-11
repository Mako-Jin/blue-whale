/**
 * 场景主题应用层（3D N2b）：换纪过渡、贴图摘挂、地面网格、`<html>` 标记与偏好读写。
 *
 * <p>钉的是"换纪不换城"这句口号背后的四件可测事实：① 材质从当前可见值插到目标值、
 * 落点精确；② 古韵的砖/石/灰泥贴图在霓虹纪摘下、退纪挂回；③ 网格只在霓虹纪且
 * 非低画质档存在；④ 脏 ID / 脏偏好一律回退古韵且不写偏好。</p>
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createCityMaterials, type MaterialTextures } from './city-materials';
import { LANTERN_BASE_COLOR, LANTERN_LIT_COLOR } from './climate';
import { CLASSIC_SCENE_THEME, NEON_SCENE_THEME } from './scene-theme';
import {
  SCENE_THEME_STORE_KEY,
  SCENE_THEME_SWITCH_SECONDS,
  applyMaterialPaletteMix,
  copySkyPalette,
  createLiveSkyPalette,
  createSceneThemeSwitch,
  lerpSkyPalette,
  parseSceneThemeParam,
  readMaterialPalette,
  readStoredSceneTheme,
  writeStoredSceneTheme,
  type SceneThemeStore,
} from './scene-theme-apply';

/** 不碰 canvas 的贴图替身 */
const NO_TEXTURES: MaterialTextures = {
  brick: () => undefined,
  stone: () => undefined,
  plaster: () => undefined,
};

/** 一张假的砖纹贴图：只用于断言"挂上 / 摘下 / 挂回" */
const FAKE_MAP = new THREE.Texture();
const FAKE_TEXTURES: MaterialTextures = {
  brick: (mat) => {
    mat.map = FAKE_MAP;
  },
  stone: (mat) => {
    (mat as THREE.MeshStandardMaterial).map = FAKE_MAP;
  },
  plaster: (mat) => {
    (mat as THREE.MeshStandardMaterial).map = FAKE_MAP;
  },
};

/** 内存版 localStorage */
function fakeStore(initial: Record<string, string> = {}): SceneThemeStore {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

/** 只需要 dataset 的假根节点（node 环境没有 DOM） */
function fakeRoot(): HTMLElement {
  return { dataset: {} as Record<string, string> } as unknown as HTMLElement;
}

describe('主题参数与偏好', () => {
  it('?theme= 只认已实现的 ID，脏值返回 null（不写偏好）', () => {
    expect(parseSceneThemeParam('neon')).toBe('neon');
    expect(parseSceneThemeParam(' NEON ')).toBe('neon');
    expect(parseSceneThemeParam('stellar')).toBeNull();
    expect(parseSceneThemeParam('')).toBeNull();
    expect(parseSceneThemeParam(null)).toBeNull();
  });

  it('偏好读写往返；脏值回退古韵', () => {
    const store = fakeStore();
    expect(readStoredSceneTheme(store)).toBe('classic');
    writeStoredSceneTheme('neon', store);
    expect(readStoredSceneTheme(store)).toBe('neon');
    expect(store.getItem(SCENE_THEME_STORE_KEY)).toBe('neon');

    const dirty = fakeStore({ [SCENE_THEME_STORE_KEY]: 'stellar' });
    expect(readStoredSceneTheme(dirty)).toBe('classic');
  });

  it('古韵灯笼两色直接引用气候层常量（不在主题包抄第二份）', () => {
    expect(CLASSIC_SCENE_THEME.lantern.base).toBe(LANTERN_BASE_COLOR);
    expect(CLASSIC_SCENE_THEME.lantern.lit).toBe(LANTERN_LIT_COLOR);
    expect(NEON_SCENE_THEME.lantern.lit).toBe(NEON_SCENE_THEME.materials.lantern.color);
  });
});

describe('天光调色盘插值', () => {
  it('可变副本与只读单例互不影响', () => {
    const live = createLiveSkyPalette();
    live.dayTop.setHex(0x123456);
    live.starsScale = 0.1;
    expect(CLASSIC_SCENE_THEME.sky.dayTop.getHex()).not.toBe(0x123456);
    expect(CLASSIC_SCENE_THEME.sky.starsScale).toBe(1);
  });

  it('中点插值落在两端之间，端点落精确值', () => {
    const live = createLiveSkyPalette();
    lerpSkyPalette(live, CLASSIC_SCENE_THEME.sky, NEON_SCENE_THEME.sky, 0.5);
    expect(live.starsScale).toBeCloseTo((1 + 0.6) / 2, 6);
    expect(live.cloudBase).toBeCloseTo((0.22 + 0.15) / 2, 6);
    expect(live.dayTop.getHex()).not.toBe(CLASSIC_SCENE_THEME.sky.dayTop.getHex());
    expect(live.dayTop.getHex()).not.toBe(NEON_SCENE_THEME.sky.dayTop.getHex());

    lerpSkyPalette(live, CLASSIC_SCENE_THEME.sky, NEON_SCENE_THEME.sky, 1);
    expect(live.dayTop.getHex()).toBe(NEON_SCENE_THEME.sky.dayTop.getHex());
    expect(live.bloomNight).toBe(0.55);
  });

  it('copySkyPalette 逐字段覆盖（不换对象）', () => {
    const live = createLiveSkyPalette();
    copySkyPalette(live, NEON_SCENE_THEME.sky);
    expect(live.fogHaze.getHex()).toBe(NEON_SCENE_THEME.sky.fogHaze.getHex());
    expect(live.vignetteDay).toBe(0.4);
  });
});

describe('材质插值', () => {
  it('中点既不是古韵也不是霓虹，落点取精确值；读回再插值不漂移', () => {
    const mats = createCityMaterials('low', NO_TEXTURES);
    const from = readMaterialPalette(mats);

    applyMaterialPaletteMix(mats, from, NEON_SCENE_THEME.materials, 0.5);
    const mid = mats.wall.color.getHex();
    expect(mid).not.toBe(0x8b8478);
    expect(mid).not.toBe(0x2b3440);

    applyMaterialPaletteMix(mats, from, NEON_SCENE_THEME.materials, 1);
    expect(mats.wall.color.getHex()).toBe(0x2b3440);
    expect(mats.gold.metalness).toBeCloseTo(0.8, 6);
    expect(mats.water.emissive.getHex()).toBe(0x0a2a33);
  });
});

describe('换纪控制器', () => {
  it('立即换纪：材质 / 天光 / 高光 / 灯笼 / <html> 标记一次到位', () => {
    const root = fakeRoot();
    const mats = createCityMaterials('low', NO_TEXTURES);
    const scene = new THREE.Scene();
    const controller = createSceneThemeSwitch({ materials: mats, scene, quality: 'low', root });

    controller.apply('neon', true);
    expect(controller.current().id).toBe('neon');
    expect(root.dataset.sceneTheme).toBe('neon');
    expect(mats.wall.color.getHex()).toBe(0x2b3440);
    expect(controller.sky().dayTop.getHex()).toBe(NEON_SCENE_THEME.sky.dayTop.getHex());
    expect(controller.highTint().getHex()).toBe(0x2ee6a8);
    expect(controller.lanternLit().getHex()).toBe(0x22d3ee);

    // 退纪不留残值：金属度 / 自发光 / 天光一起回古韵
    controller.apply('classic', true);
    expect(root.dataset.sceneTheme).toBe('classic');
    expect(mats.gold.metalness).toBeCloseTo(0.55, 6);
    expect(mats.water.emissive.getHex()).toBe(0x000000);
    expect(controller.sky().dayTop.getHex()).toBe(CLASSIC_SCENE_THEME.sky.dayTop.getHex());
    expect(controller.highTint().getHex()).toBe(0xffd2a0);
    controller.dispose();
  });

  it('脏 ID 回退古韵，且不触发一次假的换纪', () => {
    const mats = createCityMaterials('low', NO_TEXTURES);
    let changes = 0;
    const controller = createSceneThemeSwitch({
      materials: mats,
      scene: new THREE.Scene(),
      quality: 'low',
      root: null,
      onChange: () => {
        changes += 1;
      },
    });
    controller.apply('neon', true);
    expect(changes).toBe(1);
    controller.apply('neon', true);
    expect(changes).toBe(1); // 同主题重复调用不重放过渡
    controller.apply('stellar' as never, true);
    expect(controller.current().id).toBe('classic');
    expect(changes).toBe(2);
    controller.dispose();
  });

  it('过渡按 0.6s 推进：中间帧在走、结尾落精确值', () => {
    const mats = createCityMaterials('low', NO_TEXTURES);
    const controller = createSceneThemeSwitch({
      materials: mats,
      scene: new THREE.Scene(),
      quality: 'low',
      root: null,
    });
    controller.apply('neon');
    controller.update(SCENE_THEME_SWITCH_SECONDS / 2);
    expect(mats.wall.color.getHex()).not.toBe(0x8b8478);
    expect(mats.wall.color.getHex()).not.toBe(0x2b3440);

    controller.update(SCENE_THEME_SWITCH_SECONDS);
    expect(mats.wall.color.getHex()).toBe(0x2b3440);
    expect(controller.sky().dayTop.getHex()).toBe(NEON_SCENE_THEME.sky.dayTop.getHex());
    controller.dispose();
  });

  it('贴图：霓虹摘下砖/石/灰泥，退纪原样挂回', () => {
    const mats = createCityMaterials('mid', FAKE_TEXTURES);
    expect(mats.wall.map).toBe(FAKE_MAP);
    const controller = createSceneThemeSwitch({
      materials: mats,
      scene: new THREE.Scene(),
      quality: 'mid',
      root: null,
    });
    controller.apply('neon', true);
    expect(mats.wall.map).toBeNull();
    expect(mats.stone.map).toBeNull();
    expect(mats.red.map).toBeNull();
    controller.apply('classic', true);
    expect(mats.wall.map).toBe(FAKE_MAP);
    expect(mats.redDark.map).toBe(FAKE_MAP);
    controller.dispose();
  });

  it('地面网格：霓虹纪中高画质 1 个对象、退纪移除；低画质不建', () => {
    const scene = new THREE.Scene();
    const controller = createSceneThemeSwitch({
      materials: createCityMaterials('mid', NO_TEXTURES),
      scene,
      quality: 'mid',
      root: null,
    });
    controller.apply('neon', true);
    expect(scene.getObjectByName('scene-theme-grid')).toBeTruthy();
    controller.apply('classic', true);
    expect(scene.getObjectByName('scene-theme-grid')).toBeUndefined();
    controller.dispose();

    const lowScene = new THREE.Scene();
    const low = createSceneThemeSwitch({
      materials: createCityMaterials('low', NO_TEXTURES),
      scene: lowScene,
      quality: 'low',
      root: null,
    });
    low.apply('neon', true);
    expect(lowScene.getObjectByName('scene-theme-grid')).toBeUndefined();
    low.dispose();
  });
});

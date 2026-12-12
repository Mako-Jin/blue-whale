/**
 * 渲染 / 性能调试探针（P5.2 第三十六片）。
 *
 * <p>这批探针是 e2e 与真机取数的唯一出口，所以用例只钉四件事：
 * 名字与数量不能变（脚本按名调用）、读数取自注入的当前值（不是构建时的快照）、
 * 动作型探针的副作用落在该落的对象上、`?debug=1` 之外不碰全局。</p>
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { installRenderProbes, type RenderQuality } from './city-debug-render';
import { TUNE_LEVELS, type CityTune } from './city-tune';
import { createFrameStats, type FrameStats } from './frame-policy';

const PROBE_NAMES = [
  '__bwwQuality',
  '__bwwSetQuality',
  '__bwwAutoTune',
  '__bwwPerf',
  '__bwwShadow',
  '__bwwShadowSize',
  '__bwwSetVisible',
  '__bwwShadowMap',
  '__bwwDump',
  '__bwwTex',
  '__bwwScene',
  '__bwwAssets',
  '__bwwPlaques',
  '__bwwPlaqueAtlas',
  '__bwwBudget',
];

/** 替身渲染器：只实现探针读到的字段，避免起真的 WebGL 上下文 */
function fakeRenderer() {
  const shadowMap = { autoUpdate: true, needsUpdate: false, enabled: true };
  const renderer = {
    info: {
      render: { calls: 0, triangles: 0 },
      memory: { geometries: 0, textures: 0 },
      programs: [] as unknown[],
    },
    shadowMap,
    getPixelRatio: () => 2,
  };
  return { renderer: renderer as unknown as THREE.WebGLRenderer, shadowMap };
}

function harness() {
  const { renderer, shadowMap } = fakeRenderer();
  const scene = new THREE.Scene();
  const sunLight = new THREE.DirectionalLight(0xffffff, 1);
  sunLight.shadow.mapSize.set(1024, 1024);

  const calls: string[] = [];
  let autoTune = true;
  let level = 2;
  let scale = 0.75;
  let envSec = 12;
  const tune = {
    step: () => undefined,
    autoTune: () => autoTune,
    setAutoTune: (on: boolean) => {
      autoTune = on;
      calls.push(`autoTune:${on}`);
    },
    level: () => level,
    config: () => TUNE_LEVELS[level],
  } as CityTune;

  const frameStats: FrameStats = createFrameStats();
  frameStats.frames = 123;
  frameStats.jsMsEma = 4.26;

  let quality: RenderQuality = 'mid';
  let firstFrameMs: number | null = null;
  let interactiveMs: number | null = null;
  let contextLost = false;

  const target: Record<string, unknown> = { keepMe: true };
  const names = installRenderProbes(target, {
    renderer,
    scene,
    sunLight,
    tune,
    frameStats,
    quality: () => quality,
    setQuality: (next) => {
      quality = next;
      calls.push(`quality:${next}`);
    },
    renderScale: () => scale,
    envSec: () => envSec,
    firstFrameMs: () => firstFrameMs,
    interactiveMs: () => interactiveMs,
    contextLost: () => contextLost,
    pageHidden: () => false,
    plaqueLazy: () => ({
      total: 4,
      built: 1,
      pending: 3,
      unmatched: 0,
      lastBuildMs: 2,
      gate: { total: 0, built: 0, pending: 0 },
    }),
  });

  return {
    target: target as Record<string, (...args: unknown[]) => unknown>,
    names,
    calls,
    scene,
    renderer,
    shadowMap,
    sunLight,
    frameStats,
    setFirstFrame: (v: number | null) => {
      firstFrameMs = v;
    },
    setInteractive: (v: number | null) => {
      interactiveMs = v;
    },
    setContextLost: (v: boolean) => {
      contextLost = v;
    },
    setTuneState: (next: {
      autoTune?: boolean;
      level?: number;
      scale?: number;
      envSec?: number;
    }) => {
      if (next.autoTune !== undefined) autoTune = next.autoTune;
      if (next.level !== undefined) level = next.level;
      if (next.scale !== undefined) scale = next.scale;
      if (next.envSec !== undefined) envSec = next.envSec;
    },
  };
}

describe('渲染探针安装', () => {
  it('挂齐十三支探针，名字不变，且不动目标上已有的键', () => {
    const { target, names } = harness();
    expect(names).toEqual(PROBE_NAMES);
    for (const name of PROBE_NAMES) {
      expect(typeof target[name]).toBe('function');
    }
    // 正常路径的其它调试口（由 city.ts 另外挂）不能被覆盖
    expect(target.keepMe).toBe(true);
  });
});

describe('__bwwPerf', () => {
  it('读数取自此刻的帧统计与渲染器，首屏未到就给 null', () => {
    const h = harness();
    h.renderer.info.render.calls = 116;
    h.renderer.info.render.triangles = 371_000;
    h.renderer.info.memory.geometries = 210;
    h.renderer.info.memory.textures = 44;
    h.frameStats.dtEma = 1 / 49;

    const perf = h.target.__bwwPerf() as Record<string, unknown>;
    expect(perf.fps).toBe(49);
    expect(perf.jsMs).toBe(4.3);
    expect(perf.drawCalls).toBe(116);
    expect(perf.triangles).toBe(371_000);
    expect(perf.geometries).toBe(210);
    expect(perf.textures).toBe(44);
    expect(perf.quality).toBe('mid');
    expect(perf.dpr).toBe(2);
    expect(perf.bloomOn).toBe(false); // level 2 关 bloom
    expect(perf.frames).toBe(123);
    expect(perf.firstFrameMs).toBeNull();
    expect(perf.interactiveMs).toBeNull();
    expect(perf.contextLost).toBe(false);
  });

  it('首屏与上下文丢失按注入的当前值走，不会被构建时的旧值钉死', () => {
    const h = harness();
    h.setFirstFrame(1677.4);
    h.setInteractive(1732.6);
    h.setContextLost(true);

    const perf = h.target.__bwwPerf() as Record<string, unknown>;
    expect(perf.firstFrameMs).toBe(1677);
    expect(perf.interactiveMs).toBe(1733);
    expect(perf.contextLost).toBe(true);
  });
});

describe('画质与自适应', () => {
  it('__bwwSetQuality 先退出自适应再落地档位，回执两者都给', () => {
    const h = harness();
    const reply = h.target.__bwwSetQuality('low') as { quality: string; autoTune: boolean };
    expect(h.calls).toEqual(['autoTune:false', 'quality:low']);
    expect(reply).toEqual({ quality: 'low', autoTune: false });
  });

  it('__bwwAutoTune 重新打开并回读档位四数与 bloom', () => {
    const h = harness();
    h.setTuneState({ autoTune: false, level: 0, scale: 1, envSec: 6 });
    const reply = h.target.__bwwAutoTune() as Record<string, unknown>;
    expect(h.calls).toEqual(['autoTune:true']);
    expect(reply).toEqual({
      autoTune: true,
      tuneLevel: 0,
      renderScale: 1,
      envSec: 6,
      shadow: 1024,
      bloom: true,
    });
  });
});

describe('阴影与显隐', () => {
  it('__bwwSetVisible 只动名字命中的顶层组并回报名单', () => {
    const h = harness();
    const city = new THREE.Group();
    city.name = 'static-city';
    const palace = new THREE.Group();
    palace.name = 'static-palace';
    const lamp = new THREE.Group();
    lamp.name = 'bww-lamps';
    h.scene.add(city, palace, lamp);

    const hits = h.target.__bwwSetVisible('static-', false) as string[];
    expect(hits).toEqual(['static-city', 'static-palace']);
    expect(city.visible).toBe(false);
    expect(palace.visible).toBe(false);
    expect(lamp.visible).toBe(true);
  });

  it('__bwwShadowSize 先释放旧 FBO 再置空，否则改了也不重建', () => {
    const h = harness();
    const disposed: string[] = [];
    h.sunLight.shadow.map = {
      dispose: () => disposed.push('old'),
    } as unknown as THREE.WebGLRenderTarget;

    expect(h.target.__bwwShadowSize(512)).toBe(512);
    expect(h.sunLight.shadow.mapSize.y).toBe(512);
    expect(disposed).toEqual(['old']);
    expect(h.sunLight.shadow.map).toBeNull();
    expect(h.shadowMap.needsUpdate).toBe(true);
  });

  it('__bwwShadowMap 开关阴影并联动材质重编译（否则首帧还是旧程序）', () => {
    const h = harness();
    const material = new THREE.MeshBasicMaterial();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
    h.scene.add(mesh);
    // three 的 needsUpdate 只有 setter：写 true 会让 version 自增，探针的联动就靠这个
    const versionBefore = material.version;

    expect(h.target.__bwwShadowMap(false)).toBe(false);
    expect(h.shadowMap.enabled).toBe(false);
    expect(h.shadowMap.needsUpdate).toBe(true);
    expect(material.version).toBeGreaterThan(versionBefore);
  });

  it('__bwwShadow 只改自动更新，不顺手改分辨率', () => {
    const h = harness();
    const reply = h.target.__bwwShadow(false, true) as Record<string, unknown>;
    expect(h.shadowMap.autoUpdate).toBe(false);
    expect(h.shadowMap.needsUpdate).toBe(true);
    expect(reply).toEqual({ auto: false, enabled: true, size: 1024 });
  });
});

describe('场景构成', () => {
  it('__bwwDump 与 __bwwScene 直接转发 scene-probe', () => {
    const h = harness();
    const group = new THREE.Group();
    group.name = 'static-city';
    group.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()));
    h.scene.add(group);

    const dump = h.target.__bwwDump('static-city') as Array<Record<string, unknown>>;
    expect(dump.length).toBeGreaterThan(0);
    expect(dump[0].name).toBe('static-city');
    expect(dump[0].meshes).toBe(1);

    const stats = h.target.__bwwScene() as Record<string, unknown>;
    expect(Object.keys(stats).length).toBeGreaterThan(0);
  });
});

describe('__bwwBudget（P5.3 预算基线）', () => {
  /** 一棵带纹理的子树：几何 42 字节、纹理 4×4 无 mip = 64 字节 */
  function addGroup(scene: THREE.Object3D, name: string, geometry: THREE.BufferGeometry) {
    const group = new THREE.Group();
    group.name = name;
    const material = new THREE.MeshBasicMaterial();
    const tex = new THREE.Texture();
    tex.image = { width: 4, height: 4 } as unknown as HTMLImageElement;
    tex.generateMipmaps = false;
    material.map = tex;
    group.add(new THREE.Mesh(geometry, material));
    scene.add(group);
    return group;
  }

  it('资产字节、渲染器计数、阴影贴图在同一份回执里', () => {
    const h = harness();
    addGroup(h.scene, 'static-city', new THREE.BoxGeometry(1, 1, 1));
    h.renderer.info.render.calls = 116;
    h.renderer.info.render.triangles = 371_000;
    h.renderer.info.memory.geometries = 210;
    h.renderer.info.memory.textures = 44;
    h.renderer.info.programs = [1, 2, 3] as unknown as THREE.WebGLProgram[];
    // 阴影未渲染过时 map 为 null，此时不该按 mapSize² 虚报
    expect(h.sunLight.shadow.map).toBeNull();

    const budget = h.target.__bwwBudget() as Record<string, number>;
    expect(budget.drawCalls).toBe(116);
    expect(budget.triangles).toBe(371_000);
    expect(budget.rendererGeometries).toBe(210);
    expect(budget.rendererTextures).toBe(44);
    expect(budget.programs).toBe(3);
    expect(budget.shadowBytes).toBe(0);
    expect(budget.textureBytes).toBe(64);
    expect(budget.geometryBytes).toBeGreaterThan(0);
    expect(budget.totalBytes).toBe(budget.geometryBytes + budget.textureBytes);
  });

  it('阴影贴图已建时按 mapSize² × 4 计入', () => {
    const h = harness();
    h.sunLight.shadow.map = { dispose: () => undefined } as unknown as THREE.WebGLRenderTarget;
    expect((h.target.__bwwBudget() as Record<string, number>).shadowBytes).toBe(1024 * 1024 * 4);
  });

  it('传组名只量子树（殿内量 bww-interior），DC/tri 仍取整帧', () => {
    const h = harness();
    addGroup(h.scene, 'static-city', new THREE.BoxGeometry(1, 1, 1));
    const hall = addGroup(h.scene, 'bww-interior', new THREE.BoxGeometry(2, 2, 2));
    h.renderer.info.render.calls = 114;

    const whole = h.target.__bwwBudget() as Record<string, number>;
    const indoor = h.target.__bwwBudget('bww-interior') as Record<string, number>;
    expect(indoor.geometryBytes).toBeLessThan(whole.geometryBytes);
    expect(indoor.drawables).toBe(1);
    expect(hall.children.length).toBe(1);
    expect(indoor.drawCalls).toBe(114);
  });

  it('组名不匹配时退回整场——宁可给大数，不要给 0', () => {
    const h = harness();
    addGroup(h.scene, 'static-city', new THREE.BoxGeometry(1, 1, 1));
    const whole = h.target.__bwwBudget() as Record<string, number>;
    const typo = h.target.__bwwBudget('bww-interoir') as Record<string, number>;
    expect(typo.geometryBytes).toBe(whole.geometryBytes);
    expect(typo.geometryBytes).toBeGreaterThan(0);
  });
});

describe('__bwwAssets（全量清单不再只给前 8 名）', () => {
  it('回执给全量条目、按 kind 合计、按归属聚合，且合计等于预算读数', () => {
    const h = harness();
    const group = new THREE.Group();
    group.name = 'static-city';
    for (let i = 0; i < 10; i++) {
      const material = new THREE.MeshBasicMaterial({ name: `mat${i}` });
      const tex = new THREE.Texture();
      tex.image = { width: 8 + i, height: 8 } as unknown as HTMLImageElement;
      tex.generateMipmaps = false;
      material.map = tex;
      group.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material));
    }
    h.scene.add(group);

    const assets = h.target.__bwwAssets() as {
      totalBytes: number;
      byKind: Record<string, number>;
      byOwner: Array<{ owner: string; bytes: number; items: number }>;
      items: Array<{ label: string; kind: string; bytes: number }>;
    };
    const budget = h.target.__bwwBudget() as Record<string, number>;
    /* 10 张纹理 + 10 个几何：top 只能装 8 条，这里必须 20 条全在 */
    expect(assets.items).toHaveLength(20);
    expect(assets.items[0].bytes).toBeGreaterThanOrEqual(assets.items[1].bytes);
    expect(assets.totalBytes).toBe(budget.totalBytes);
    expect(assets.byKind.texture).toBe(budget.textureBytes);
    expect(assets.byKind.geometry).toBe(budget.geometryBytes);
    /* 10 个材质名各一行 + 几何全归到 static-city 一行 */
    expect(assets.byOwner).toHaveLength(11);
    const city = assets.byOwner.find((o) => o.owner === 'static-city');
    expect(city?.items).toBe(10);
    expect(city?.bytes).toBe(budget.geometryBytes);
  });

  it('limit 只截断 items，合计不变；namePart 不匹配时退回整场', () => {
    const h = harness();
    const group = new THREE.Group();
    group.name = 'static-city';
    group.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()));
    h.scene.add(group);

    const cut = h.target.__bwwAssets(undefined, 1) as { totalBytes: number; items: unknown[] };
    const full = h.target.__bwwAssets() as { totalBytes: number; items: unknown[] };
    expect(cut.items).toHaveLength(1);
    expect(cut.totalBytes).toBe(full.totalBytes);

    const typo = h.target.__bwwAssets('static-citty') as { totalBytes: number };
    expect(typo.totalBytes).toBe(full.totalBytes);
  });
});

describe('__bwwTex（导出脱离 DOM 的 Canvas 贴图）', () => {
  /** 造一张"像 canvas 的东西"：探针只要求 `toDataURL`，不要求真的能画 */
  function canvasLike(w: number, h: number, url = 'data:image/png;base64,AAAA') {
    return { width: w, height: h, toDataURL: () => url };
  }

  function addTextured(scene: THREE.Object3D, meshName: string, image: unknown) {
    const group = new THREE.Group();
    group.name = 'bww-interior';
    const material = new THREE.MeshBasicMaterial();
    material.map = new THREE.Texture(image as HTMLCanvasElement);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), material);
    mesh.name = meshName;
    group.add(mesh);
    scene.add(group);
  }

  it('按 mesh 名找到贴图并原样导出：尺寸是贴图像素，不是它在场景里的米数', () => {
    const h = harness();
    addTextured(h.scene, 'bww-interior-backdrop', canvasLike(512, 256));
    const out = h.target.__bwwTex('bww-interior-backdrop') as Array<Record<string, unknown>>;
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ mesh: 'bww-interior-backdrop', w: 512, h: 256 });
    expect(out[0].url).toBe('data:image/png;base64,AAAA');
  });

  it('普通图片纹理（没有 toDataURL）直接跳过：压缩纹理的 mip 数组导出不了', () => {
    const h = harness();
    addTextured(h.scene, 'bww-wall', { width: 8, height: 8 });
    expect(h.target.__bwwTex('bww-wall')).toEqual([]);
  });

  it('名字不匹配返回空数组，不抛错（传错的组名不该让调试页崩）', () => {
    const h = harness();
    addTextured(h.scene, 'bww-interior-backdrop', canvasLike(512, 256));
    expect(h.target.__bwwTex('bww-interoir')).toEqual([]);
  });
});

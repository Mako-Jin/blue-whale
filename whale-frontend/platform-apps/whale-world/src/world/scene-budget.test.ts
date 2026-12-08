/**
 * 场景资产体量估算（P5.3 第一片）。
 *
 * <p>这个模块的价值全在**口径**：算错一倍不会让页面报错，只会让预算表失去意义。
 * 所以用例只钉五件容易被写错的事——去重（几何/纹理都不能按 mesh 累加）、
 * 实例矩阵（挂在 mesh 上，按几何去重必漏）、mip 系数与压缩纹理的两套算法、
 * 不可见对象照样计入驻留、以及「量不到就给大数不给 0」。</p>
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  estimateGeometryBytes,
  estimateSceneBudget,
  estimateTextureBytes,
  formatBytes,
  listSceneAssets,
} from './scene-budget';

/** 顶点数可控的最小几何：position 每个 float 4 字节，索引按 Uint16 记 2 字节 */
function triangle(vertices = 3, indexed = true): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array(vertices * 3), 3),
  );
  if (indexed) geometry.setIndex([0, 1, 2]);
  return geometry;
}

/** 造一张「有像素」的纹理：node 环境没有 Image，宽高对象就够（估算只读宽高） */
function texture(width: number, height: number, patch: Partial<THREE.Texture> = {}): THREE.Texture {
  const tex = new THREE.Texture();
  tex.image = { width, height } as unknown as HTMLImageElement;
  Object.assign(tex, patch);
  return tex;
}

describe('estimateGeometryBytes', () => {
  it('顶点 + 索引逐个累加（3 顶点 Float32 = 36B，索引 Uint16 = 6B）', () => {
    expect(estimateGeometryBytes(triangle(3, true))).toBe(42);
    expect(estimateGeometryBytes(triangle(3, false))).toBe(36);
  });

  it('交错属性读 data.array（它与几何不共享缓冲区，按 attribute.array 会算成 0）', () => {
    const geometry = new THREE.BufferGeometry();
    const interleaved = new THREE.InterleavedBuffer(new Float32Array(24), 2);
    geometry.setAttribute('position', new THREE.InterleavedBufferAttribute(interleaved, 3, 0));
    expect(estimateGeometryBytes(geometry)).toBe(96);
  });
});

describe('estimateTextureBytes', () => {
  it('RGBA8 按 4 字节/像素算，默认生成 mip 再乘 4/3', () => {
    // 4×4×4 = 64，mip 链约 1.33 倍 → 85
    expect(estimateTextureBytes(texture(4, 4))).toBe(85);
  });

  it('关掉 mip（generateMipmaps=false 或用 LinearFilter）就不乘 4/3', () => {
    expect(estimateTextureBytes(texture(4, 4, { generateMipmaps: false }))).toBe(64);
    expect(estimateTextureBytes(texture(4, 4, { minFilter: THREE.LinearFilter }))).toBe(64);
  });

  it('格式决定分量数：Red 是 1 字节/像素，Float RGBA 是 16 字节/像素', () => {
    expect(
      estimateTextureBytes(texture(10, 10, { format: THREE.RedFormat, generateMipmaps: false })),
    ).toBe(100);
    expect(
      estimateTextureBytes(texture(10, 10, { type: THREE.FloatType, generateMipmaps: false })),
    ).toBe(1600);
  });

  it('压缩纹理：image 是逐级 mip 数组，直接累加 data.byteLength', () => {
    const compressed = new THREE.Texture();
    compressed.image = [
      { width: 64, height: 64, data: { byteLength: 2048 } },
      { width: 32, height: 32, data: { byteLength: 512 } },
    ] as unknown as HTMLImageElement;
    expect(estimateTextureBytes(compressed)).toBe(2560);
  });

  it('没有像素的纹理记 0（还没解码的 CanvasTexture 不该算成若干 MB）', () => {
    expect(estimateTextureBytes(new THREE.Texture())).toBe(0);
  });
});

describe('estimateSceneBudget', () => {
  it('空场景全 0，不抛', () => {
    expect(estimateSceneBudget(new THREE.Scene())).toEqual({
      drawables: 0,
      geometries: 0,
      textures: 0,
      materials: 0,
      geometryBytes: 0,
      textureBytes: 0,
      totalBytes: 0,
      top: {},
    });
  });

  it('同一几何被三个 mesh 共用：只算一次（按 mesh 累加会放大三倍）', () => {
    const scene = new THREE.Scene();
    const geometry = triangle();
    const material = new THREE.MeshBasicMaterial();
    for (let i = 0; i < 3; i++) scene.add(new THREE.Mesh(geometry, material));
    const budget = estimateSceneBudget(scene);
    expect(budget.drawables).toBe(3);
    expect(budget.geometries).toBe(1);
    expect(budget.geometryBytes).toBe(42);
  });

  it('同一纹理被两个材质引用：只算一次，材质各算一个', () => {
    const scene = new THREE.Scene();
    const geometry = triangle();
    const shared = texture(8, 8, { name: 'wall.png', generateMipmaps: false });
    const a = new THREE.MeshBasicMaterial();
    const b = new THREE.MeshBasicMaterial();
    a.map = shared;
    b.map = shared;
    a.color.setHex(0xffffff);
    scene.add(new THREE.Mesh(geometry, a));
    scene.add(new THREE.Mesh(geometry, b));
    const budget = estimateSceneBudget(scene);
    expect(budget.materials).toBe(2);
    expect(budget.textures).toBe(1);
    expect(budget.textureBytes).toBe(8 * 8 * 4);
  });

  it('多材质数组：每个材质的纹理都算，别只看 material[0]', () => {
    const scene = new THREE.Scene();
    const face = new THREE.MeshBasicMaterial();
    face.map = texture(4, 4, { name: 'face', generateMipmaps: false });
    const side = new THREE.MeshBasicMaterial();
    side.map = texture(2, 2, { name: 'side', generateMipmaps: false });
    scene.add(new THREE.Mesh(triangle(), [face, side]));
    const budget = estimateSceneBudget(scene);
    expect(budget.materials).toBe(2);
    expect(budget.textureBytes).toBe(16 * 4 + 4 * 4);
  });

  it('ShaderMaterial.uniforms 里的纹理也算（自定义材质不走 map 槽位）', () => {
    const scene = new THREE.Scene();
    const shader = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: texture(4, 4, { name: 'u', generateMipmaps: false }) } },
    });
    scene.add(new THREE.Mesh(triangle(), shader));
    expect(estimateSceneBudget(scene).textureBytes).toBe(64);
  });

  it('InstancedMesh 的实例矩阵计入体量，且不污染几何计数', () => {
    const scene = new THREE.Scene();
    const mesh = new THREE.InstancedMesh(triangle(), new THREE.MeshBasicMaterial(), 8);
    mesh.name = 'lamps';
    scene.add(mesh);
    const budget = estimateSceneBudget(scene);
    expect(budget.geometries).toBe(1);
    // 8 个 4×4 矩阵 × 4 字节 = 512
    expect(budget.geometryBytes).toBe(42 + 8 * 16 * 4);
    expect(Object.keys(budget.top)).toContain('lamps×8');
  });

  it('不可见对象照样计入（预算是驻留成本，不是本帧成本）', () => {
    const scene = new THREE.Scene();
    const hidden = new THREE.Mesh(triangle(), new THREE.MeshBasicMaterial());
    hidden.visible = false;
    scene.add(hidden);
    const budget = estimateSceneBudget(scene);
    expect(budget.drawables).toBe(1);
    expect(budget.geometryBytes).toBe(42);
  });

  it('可以只量子树（殿内挂载点是 bww-interior 组）', () => {
    const scene = new THREE.Scene();
    const city = new THREE.Group();
    city.name = 'bww-city';
    city.add(new THREE.Mesh(triangle(), new THREE.MeshBasicMaterial()));
    const hall = new THREE.Group();
    hall.name = 'bww-interior';
    const big = triangle(30);
    hall.add(new THREE.Mesh(big, new THREE.MeshBasicMaterial()));
    scene.add(city, hall);
    expect(estimateSceneBudget(scene).geometryBytes).toBe(42 + 366);
    const hallBudget = estimateSceneBudget(hall);
    expect(hallBudget.drawables).toBe(1);
    expect(hallBudget.geometryBytes).toBe(gunIndexedBytes());
  });

  it('匿名纹理用「宽×高@归属」当标签：光有尺寸不知道是谁挂的，等于没法动刀', () => {
    const scene = new THREE.Scene();
    const holder = new THREE.Group();
    holder.name = 'mapground';
    const material = new THREE.MeshBasicMaterial();
    material.map = texture(1024, 512, { generateMipmaps: false });
    holder.add(new THREE.Mesh(triangle(), material));
    scene.add(holder);
    expect(Object.keys(estimateSceneBudget(scene).top)).toContain('1024×512@mapground');
  });

  it('归属优先取材质名（比祖先组名更精确），没有才退回最近的具名组', () => {
    const scene = new THREE.Scene();
    const named = new THREE.Group();
    named.name = 'bww-interior';
    const byMaterial = new THREE.MeshBasicMaterial();
    byMaterial.name = 'backdrop-mat';
    byMaterial.map = texture(4, 4, { generateMipmaps: false });
    named.add(new THREE.Mesh(triangle(), byMaterial));
    const byGroup = new THREE.MeshBasicMaterial();
    byGroup.map = texture(8, 8, { generateMipmaps: false });
    named.add(new THREE.Mesh(triangle(), byGroup));
    scene.add(named);
    const keys = Object.keys(estimateSceneBudget(scene).top);
    expect(keys).toContain('4×4@backdrop-mat');
    expect(keys).toContain('8×8@bww-interior');
  });

  it('几何标签也带归属：`类型@归属` 才能判断该降分段还是该合批', () => {
    const scene = new THREE.Scene();
    const ground = new THREE.Mesh(triangle(20), new THREE.MeshBasicMaterial());
    ground.name = 'city-ground';
    scene.add(ground);
    const keys = Object.keys(estimateSceneBudget(scene).top);
    expect(keys).toContain('BufferGeometry@city-ground');
  });

  it('几何有名字时优先用名字（一个 mesh 挂了无数匿名几何时仍可分）', () => {
    const scene = new THREE.Scene();
    const geo = triangle();
    geo.name = 'ground-grid';
    scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial()));
    expect(Object.keys(estimateSceneBudget(scene).top)).toContain('ground-grid@BufferGeometry');
  });

  it('top 按字节降序，最多 8 条，超标时能直接看到是谁', () => {
    const scene = new THREE.Scene();
    for (let i = 0; i < 12; i++) {
      const material = new THREE.MeshBasicMaterial();
      material.map = texture(4 * (i + 1), 4, { name: `t${i}`, generateMipmaps: false });
      scene.add(new THREE.Mesh(triangle(), material));
    }
    const keys = Object.keys(estimateSceneBudget(scene).top);
    expect(keys.length).toBe(8);
    expect(keys[0]).toBe('t11');
    expect(keys.at(-1)).toBe('t4');
  });
});

describe('listSceneAssets（全量清单 + 按归属聚合）', () => {
  /* 三个归属各挂一点东西：一座殿两张贴图 + 一个几何、一个 GLB 组、一个实例网格 */
  function scene3() {
    const scene = new THREE.Scene();
    const hall = new THREE.Group();
    hall.name = 'bww-interior';
    for (const [w, name] of [
      [64, 'plaque'],
      [32, 'backdrop'],
    ] as const) {
      const material = new THREE.MeshBasicMaterial({ name: `${name}-mat` });
      material.map = texture(w, w, { generateMipmaps: false });
      hall.add(new THREE.Mesh(triangle(), material));
    }
    const gate = new THREE.Group();
    gate.name = 'jinwu-gate.glb';
    const geo = triangle();
    geo.name = 'gate-slab';
    gate.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial()));
    const lamps = new THREE.InstancedMesh(triangle(), new THREE.MeshBasicMaterial(), 4);
    lamps.name = 'lamps';
    scene.add(hall, gate, lamps);
    return scene;
  }

  it('不给 limit 时给全量，合计与 kind 分项对得上', () => {
    const listing = listSceneAssets(scene3());
    /* 2 张贴图 + 4 个几何（两个 mesh 各一个 + 门楼 + 实例网格自带）+ 1 个实例矩阵 */
    expect(listing.items).toHaveLength(7);
    expect(listing.byKind.texture).toBe(64 * 64 * 4 + 32 * 32 * 4);
    expect(listing.byKind.instances).toBe(4 * 16 * 4);
    /* 四个几何：两张贴图各挂一个 triangle（42B）、门楼一个、实例网格自带一个 */
    expect(listing.byKind.geometry).toBe(4 * 42);
    expect(listing.totalBytes).toBe(
      listing.byKind.geometry + listing.byKind.texture + listing.byKind.instances,
    );
  });

  it('按归属聚合：同一归属的贴图 + 几何合起来算一行', () => {
    const listing = listSceneAssets(scene3());
    const byOwner = Object.fromEntries(listing.byOwner.map((o) => [o.owner, o]));
    /* 纹理归属取材质名，几何归属取最近的具名祖先 —— 两者口径不同，正好一测 */
    expect(byOwner['plaque-mat'].bytes).toBe(64 * 64 * 4);
    expect(byOwner['bww-interior'].bytes).toBe(2 * 42);
    expect(byOwner['jinwu-gate.glb'].bytes).toBe(42);
    expect(byOwner.lamps).toEqual({ owner: 'lamps', bytes: 4 * 16 * 4 + 42, items: 2 });
    /* 聚合按字节降序：贴图归属在最前 */
    expect(listing.byOwner[0].owner).toBe('plaque-mat');
  });

  it('limit 只截断 items，合计与聚合仍是全量（截断不该让总量变轻）', () => {
    const full = listSceneAssets(scene3());
    const cut = listSceneAssets(scene3(), 2);
    expect(cut.items).toHaveLength(2);
    expect(cut.totalBytes).toBe(full.totalBytes);
    expect(cut.byOwner).toHaveLength(full.byOwner.length);
    expect(cut.items[0].bytes).toBe(full.items[0].bytes);
  });

  it('与 estimateSceneBudget 同源：两边的几何/纹理合计逐位相同', () => {
    const scene = scene3();
    const budget = estimateSceneBudget(scene);
    const listing = listSceneAssets(scene);
    expect(listing.byKind.texture).toBe(budget.textureBytes);
    expect(listing.totalBytes).toBe(budget.totalBytes);
  });
});

describe('formatBytes', () => {
  it('三档单位（B / KB / MB），0 与非法值给 0', () => {
    expect(formatBytes(0)).toBe('0');
    expect(formatBytes(-1)).toBe('0');
    expect(formatBytes(512)).toBe('512B');
    expect(formatBytes(2048)).toBe('2.0KB');
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.00MB');
  });
});

/** 30 顶点 + 索引的字节数（`triangle(30)` 用），写死以免断言跟着实现漂 */
function gunIndexedBytes(): number {
  return 30 * 3 * 4 + 3 * 2;
}

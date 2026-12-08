/**
 * 场景资产体量估算（P5.3 第一片，给「加载预算」提供可复现的分母）。
 *
 * <p>P5.3 要动的是「进门 15 米预加载、LOD、Draco/meshopt、纹理图集」。动之前必须先有
 * 一条**能在本机复现的基线**，否则任何优化都无从判定有没有用。已有探针能给出
 * `drawCalls / triangles / geometries / textures`（`__bwwPerf`）与复用明细
 * （`__bwwScene`），缺的只有一件：**这些资产到底多大**。</p>
 *
 * <p>浏览器的 WebGL 不暴露显存占用（没有 `gl.getParameter` 能给 VRAM），所以这里给的是
 * **CPU 侧资产的理论字节数**：几何按 attribute/index 的 `array.byteLength` 累加，纹理按
 * `宽 × 高 × 每像素字节 × mip 系数` 估算。它与 GPU 实际分配会有差（对齐、压缩纹理、
 * 驱动的 swizzle 都不算），但**同一个引擎版本下它是稳定的**，足以当预算分母与回归基线。
 * 结论里请写「资产字节」而不是「显存占用」。</p>
 *
 * <p>三个必须踩准的口径：</p>
 * <ul>
 *   <li><b>按对象去重</b>：一座城几百个 mesh 共用几十个几何，按 mesh 累加会把体量放大十倍；
 *       同一张纹理被 18 个材质引用也只该算一次（`uuid` 作键）。</li>
 *   <li><b>实例矩阵要算</b>：`InstancedMesh` 的 `instanceMatrix` 挂在 mesh 上而不是几何上，
 *       按几何去重必然漏掉；几百个实例的矩阵是实打实的几十 KB。</li>
 *   <li><b>不可见的也要算</b>：`visible = false` 只是不画，纹理和几何该占的还是占着——
 *       预算要的是「驻留成本」，不是「本帧成本」。</li>
 * </ul>
 */

import * as THREE from 'three';

/** 一份资产体量读数（字节数为估算，见文件头口径说明） */
export interface SceneBudget {
  /** 可绘制对象数（Mesh / InstancedMesh / Line / Points / Sprite） */
  drawables: number;
  /** 去重后的几何数 */
  geometries: number;
  /** 去重后的纹理数（只算被材质真正引用的） */
  textures: number;
  /** 去重后的材质数 */
  materials: number;
  /** 顶点 + 索引 + 实例矩阵的字节数 */
  geometryBytes: number;
  /** 纹理像素字节数（含 mip 系数） */
  textureBytes: number;
  /** 上述两项之和 */
  totalBytes: number;
  /** 体量前 8 名，形如 `'1000×700@yutu-map-ground'` / `'PlaneGeometry@city-ground'`——超标时直接指出是谁 */
  top: Record<string, number>;
}

const DRAWABLE = (o: THREE.Object3D): boolean =>
  o instanceof THREE.Mesh ||
  o instanceof THREE.Line ||
  o instanceof THREE.Points ||
  o instanceof THREE.Sprite;

/** 每像素字节：分量数 × 每分量字节数。未知格式按 RGBA8 记（宁可高估） */
function bytesPerPixel(texture: THREE.Texture): number {
  const components =
    texture.format === THREE.RedFormat
      ? 1
      : texture.format === THREE.RGFormat
        ? 2
        : texture.format === THREE.RGBFormat
          ? 3
          : 4;
  const perComponent =
    texture.type === THREE.FloatType
      ? 4
      : texture.type === THREE.HalfFloatType
        ? 2
        : 1;
  return components * perComponent;
}

/** 是否真的会生成 mip 链（`generateMipmaps` 关掉或用了无 mip 的过滤方式就不该乘 4/3） */
function hasMips(texture: THREE.Texture): boolean {
  const noMipFilter =
    texture.minFilter === THREE.NearestFilter || texture.minFilter === THREE.LinearFilter;
  return texture.generateMipmaps && !noMipFilter;
}

/**
 * 单张纹理的估算字节数。
 *
 * <p>压缩纹理（`CompressedTexture`）的 `image` 是**逐级 mip 的数组**，每级自带
 * `data.byteLength`，直接累加即可，不必再乘 4/3。</p>
 */
export function estimateTextureBytes(texture: THREE.Texture): number {
  const image = texture.image as unknown;
  if (Array.isArray(image)) {
    return image.reduce((sum, level) => {
      const data = (level as { data?: { byteLength?: number } }).data;
      return sum + (data?.byteLength ?? 0);
    }, 0);
  }
  const size = image as { width?: number; height?: number } | null;
  const w = size?.width ?? 0;
  const h = size?.height ?? 0;
  if (!w || !h) return 0;
  const base = w * h * bytesPerPixel(texture);
  return hasMips(texture) ? Math.round((base * 4) / 3) : base;
}

/** 几何的估算字节数：所有属性 + 索引。交错属性读 `data.array`，普通属性读 `array` */
export function estimateGeometryBytes(geometry: THREE.BufferGeometry): number {
  let bytes = geometry.index?.array?.byteLength ?? 0;
  for (const attribute of Object.values(geometry.attributes)) {
    if (!attribute) continue;
    const plain = (attribute.array as unknown as { byteLength?: number } | undefined)?.byteLength;
    const interleaved = (
      attribute as { data?: { array?: { byteLength?: number } } }
    ).data?.array?.byteLength;
    bytes += plain ?? interleaved ?? 0;
  }
  return bytes;
}

/** 取材质真正引用的纹理（普通槽位 + `ShaderMaterial.uniforms`，含数组与外层 value） */
function texturesOf(material: THREE.Material, sink: (t: THREE.Texture) => void): void {
  for (const value of Object.values(material as unknown as Record<string, unknown>)) {
    if (value instanceof THREE.Texture) sink(value);
  }
  const uniforms = (material as unknown as { uniforms?: Record<string, { value?: unknown }> })
    .uniforms;
  if (!uniforms) return;
  for (const uniform of Object.values(uniforms)) {
    const value = uniform?.value;
    if (value instanceof THREE.Texture) sink(value);
    else if (Array.isArray(value)) {
      for (const entry of value) if (entry instanceof THREE.Texture) sink(entry);
    }
  }
}

/**
 * 纹理标签：有名字用名字，没有就用 `宽×高@归属`。
 *
 * <p>带归属是必须的：报表里一行 `1024×512 = 2.67MB` 无法行动——不知道是谁挂的，
 * 就只能一层层 `__bwwDump` 挖。归属取"最近的具名祖先"，因为真正有意义的容器名
 * （`bww-interior`、`mapground`）挂在组上，单个 mesh 往往没有名字。</p>
 */
function textureLabel(texture: THREE.Texture, owner: string): string {
  if (texture.name) return texture.name;
  const image = texture.image as { width?: number; height?: number } | null;
  if (image?.width && image?.height) return `${image.width}×${image.height}@${owner}`;
  return `anon:${texture.uuid.slice(0, 6)}@${owner}`;
}

/**
 * 几何标签：有名字用名字，没有用 `类型@归属`。
 *
 * <p>和纹理同理，几何也必须带归属：`PlaneGeometry:1a2b3c` 这种标签只能告诉你
 * "有个平面几何挺大"，无法判断该降分段、该 LOD 还是该合批。归到 `city-ground`
 * 就是一句话——地面网格。</p>
 */
function geometryLabel(geometry: THREE.BufferGeometry, owner: string): string {
  return `${geometry.name || geometry.type}@${owner}`;
}

/** 最近的具名祖先（含自身）：容器名比 mesh 名更有信息量 */
function ownerName(object: THREE.Object3D, fallback: string): string {
  let node: THREE.Object3D | null = object;
  while (node) {
    if (node.name) return node.name;
    node = node.parent;
  }
  return fallback;
}

/** 资产的三种来路：几何属性、纹理像素、实例矩阵（挂在 mesh 上而不在几何里） */
export type AssetKind = 'geometry' | 'texture' | 'instances';

/** 清单里的一项：`label` 已经是「名字@归属」或「宽×高@归属」 */
export interface AssetEntry {
  label: string;
  owner: string;
  kind: AssetKind;
  bytes: number;
}

/** 全量清单：`top` 只给前 8 名，砍掉一刀之后下一刀该砍谁就看不出来了 */
export interface AssetListing {
  totalBytes: number;
  byKind: Record<AssetKind, number>;
  /** 按归属聚合：一座殿 / 一个 GLB 的几何与贴图合起来看，才知道"是谁在占地方" */
  byOwner: Array<{ owner: string; bytes: number; items: number }>;
  /** 全部条目，按字节降序（`limit` 只截断这里，不影响上面的合计） */
  items: AssetEntry[];
}

interface Collected {
  drawables: number;
  geometries: Map<string, AssetEntry>;
  textures: Map<string, AssetEntry>;
  materials: Set<string>;
  instances: AssetEntry[];
  geometryBytes: number;
}

/**
 * 走一遍场景，把几何 / 纹理 / 实例矩阵都收成带归属的条目。
 *
 * <p>合计与清单共用这一遍：`estimateSceneBudget` 只要合计与前 8 名，`listSceneAssets`
 * 要全量，两者分别再遍历一次毫无必要，而且口径会慢慢漂开。</p>
 */
function collectAssets(root: THREE.Object3D): Collected {
  const collected: Collected = {
    drawables: 0,
    geometries: new Map(),
    textures: new Map(),
    materials: new Set(),
    instances: [],
    geometryBytes: 0,
  };

  root.traverse((object) => {
    if (!DRAWABLE(object)) return;
    collected.drawables++;
    const mesh = object as THREE.Mesh;
    const geometry = mesh.geometry as THREE.BufferGeometry | undefined;
    const owner = ownerName(object, geometry?.type ?? object.type);
    if (geometry && !collected.geometries.has(geometry.uuid)) {
      const bytes = estimateGeometryBytes(geometry);
      collected.geometries.set(geometry.uuid, {
        label: geometryLabel(geometry, owner),
        owner,
        kind: 'geometry',
        bytes,
      });
      collected.geometryBytes += bytes;
    }
    /* 实例数据挂在 mesh 上而不是几何上：按几何去重必然漏掉，得单独记一笔 */
    if (object instanceof THREE.InstancedMesh) {
      const bytes =
        (object.instanceMatrix?.array?.byteLength ?? 0) +
        (object.instanceColor?.array?.byteLength ?? 0);
      if (bytes > 0) {
        collected.instances.push({
          label: `${object.name || object.type}×${object.count}`,
          owner: ownerName(object, object.type),
          kind: 'instances',
          bytes,
        });
        collected.geometryBytes += bytes;
      }
    }
    const list = Array.isArray(mesh.material)
      ? (mesh.material as THREE.Material[])
      : mesh.material
        ? [mesh.material as THREE.Material]
        : [];
    for (const material of list) {
      collected.materials.add(material.uuid);
      const textureOwner = material.name || owner;
      texturesOf(material, (texture) => {
        if (collected.textures.has(texture.uuid)) return;
        collected.textures.set(texture.uuid, {
          label: textureLabel(texture, textureOwner),
          owner: textureOwner,
          kind: 'texture',
          bytes: estimateTextureBytes(texture),
        });
      });
    }
  });

  return collected;
}

/**
 * 估算整棵场景的资产体量。
 *
 * @param scene 根对象（殿内就传 `interior.group`，可以只量一间屋）
 */
export function estimateSceneBudget(scene: THREE.Object3D): SceneBudget {
  const collected = collectAssets(scene);
  let textureBytes = 0;
  const top: Array<[string, number]> = collected.instances.map((e) => [e.label, e.bytes]);
  for (const entry of collected.textures.values()) {
    textureBytes += entry.bytes;
    if (entry.bytes > 0) top.push([entry.label, entry.bytes]);
  }
  for (const entry of collected.geometries.values()) {
    if (entry.bytes > 0) top.push([entry.label, entry.bytes]);
  }

  return {
    drawables: collected.drawables,
    geometries: collected.geometries.size,
    textures: collected.textures.size,
    materials: collected.materials.size,
    geometryBytes: collected.geometryBytes,
    textureBytes,
    totalBytes: collected.geometryBytes + textureBytes,
    top: Object.fromEntries(
      top
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([name, bytes]) => [name, bytes]),
    ),
  };
}

/**
 * 全量资产清单（P5.3 第五片）。
 *
 * <p>`estimateSceneBudget().top` 只给前 8 名，够判「有没有超标」，不够判「下一刀砍谁」：
 * 砍掉地面与匾额之后，表里剩下的名字会换一批，而总量还可能不动。这里给全量条目 +
 * 按归属聚合，回答的是另一个问题：**这 80 多兆到底是谁在占**。</p>
 *
 * @param root 根对象（整场传 `scene`，殿内传 `interior.group`）
 * @param limit 只截断 `items`，合计与聚合始终是全量
 */
export function listSceneAssets(root: THREE.Object3D, limit = Number.POSITIVE_INFINITY): AssetListing {
  const collected = collectAssets(root);
  const items: AssetEntry[] = [
    ...collected.instances,
    ...collected.textures.values(),
    ...collected.geometries.values(),
  ].sort((a, b) => b.bytes - a.bytes);

  const byKind: Record<AssetKind, number> = { geometry: 0, texture: 0, instances: 0 };
  const owners = new Map<string, { bytes: number; items: number }>();
  for (const entry of items) {
    byKind[entry.kind] += entry.bytes;
    const slot = owners.get(entry.owner) ?? { bytes: 0, items: 0 };
    slot.bytes += entry.bytes;
    slot.items += 1;
    owners.set(entry.owner, slot);
  }

  return {
    totalBytes: byKind.geometry + byKind.texture + byKind.instances,
    byKind,
    byOwner: [...owners.entries()]
      .map(([owner, slot]) => ({ owner, ...slot }))
      .sort((a, b) => b.bytes - a.bytes),
    items: items.slice(0, limit === Number.POSITIVE_INFINITY ? items.length : limit),
  };
}

/** 字节数的可读写法：预算表里 `1.2MB` 比 `1258291` 好认 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0';
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)}MB`;
}

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import cityLayout from './city-layout.json';
import {
  validateAssetManifest,
  type AssetManifest,
} from './asset-manifest';
import { glbBudgetBytes } from './performance-budget';

const MODELS_DIR = fileURLToPath(new URL('../../public/assets/models/', import.meta.url));

/** city-layout 父节点 → 四级分区 */
const ZONE_BY_PARENT: Record<string, AssetManifest['zone']> = {
  'royal-city': 'royal',
  'inner-city': 'inner',
  'outer-city': 'outer',
};

interface CityNode {
  nodeKey: string;
  nodeType: string;
  parentKey: string | null;
}

interface GlbPrimitive {
  indices?: number;
  attributes: { POSITION: number };
}

interface GlbJson {
  meshes?: Array<{ primitives?: GlbPrimitive[] }>;
  accessors?: Array<{ count?: number }>;
  materials?: Array<{ name?: string }>;
}

const zoneByNode = new Map<string, AssetManifest['zone']>();
for (const node of (cityLayout as { buildings: CityNode[] }).buildings) {
  if (node.nodeType === 'BUILDING' && node.parentKey) {
    const zone = ZONE_BY_PARENT[node.parentKey];
    if (zone) {
      zoneByNode.set(node.nodeKey, zone);
    }
  }
}

const manifestModules = import.meta.glob('./asset-manifests/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>;

const manifests = Object.entries(manifestModules).map(([source, data]) => ({ source, data }));
const sample = manifestModules['./asset-manifests/shushu-hall.json'] as AssetManifest;

/**
 * 读取 GLB 的 JSON chunk：材质名、三角面与字节数。
 *
 * @param filePath GLB 路径
 * @returns 元数据
 */
function readGlbSummary(filePath: string): {
  materials: string[];
  triangles: number;
  bytes: number;
} {
  const buffer = readFileSync(filePath);
  expect(buffer.toString('utf8', 0, 4)).toBe('glTF');
  expect(buffer.readUInt32LE(4)).toBe(2);
  const jsonLength = buffer.readUInt32LE(12);
  const json = JSON.parse(buffer.subarray(20, 20 + jsonLength).toString('utf8')) as GlbJson;
  const triangles = (json.meshes ?? [])
    .flatMap((mesh) => mesh.primitives ?? [])
    .reduce((sum, primitive) => {
      const accessor = json.accessors?.[primitive.indices ?? primitive.attributes.POSITION];
      return sum + Math.floor((accessor?.count ?? 0) / 3);
    }, 0);
  return {
    materials: (json.materials ?? []).map((material) => material.name ?? ''),
    triangles,
    bytes: buffer.length,
  };
}

describe('asset-manifest', () => {
  it('清单元数据自洽，且 nodeKey / 分区与 city-layout 一致', () => {
    expect(manifests.length).toBeGreaterThan(0);
    for (const { source, data } of manifests) {
      expect(validateAssetManifest(data), source).toEqual([]);
      const manifest = data as AssetManifest;
      expect(zoneByNode.get(manifest.nodeKey), `${source} 的 nodeKey`).toBe(manifest.zone);
    }
  });

  it('清单与磁盘 GLB 对账：文件存在、体积达标、材质与三角面一致', () => {
    for (const { data } of manifests) {
      const manifest = data as AssetManifest;
      for (const lod of manifest.lods) {
        const filePath = join(MODELS_DIR, lod.file);
        const summary = readGlbSummary(filePath);
        expect(summary.bytes, `${lod.file} 体积`).toBeLessThanOrEqual(glbBudgetBytes(lod.file));
        expect(summary.triangles, `${lod.file} 三角面`).toBe(lod.triangles);
      }
      const lod0Spec = manifest.lods.find((lod) => lod.level === 0);
      if (!lod0Spec) {
        throw new Error(`${manifest.nodeKey} 缺少 LOD0`);
      }
      const lod0 = readGlbSummary(join(MODELS_DIR, lod0Spec.file));
      expect(new Set(lod0.materials)).toEqual(new Set(manifest.materials.map((item) => item.name)));
    }
  });

  it('数枢殿样品为 legacy 存量资产，已标注豁免原因', () => {
    expect(sample.legacy).toBe(true);
    expect(sample.notes).toBeTruthy();
  });

  it('拒绝非 1:1 单位', () => {
    const broken = structuredClone(sample);
    broken.units.scale = 2;
    expect(validateAssetManifest(broken).join('\n')).toContain('units.scale');
  });

  it('拒绝非按米展 UV', () => {
    const broken = structuredClone(sample);
    broken.uv.perMeter = false;
    expect(validateAssetManifest(broken).join('\n')).toContain('uv.perMeter');
  });

  it('拒绝未知材质部件', () => {
    const broken = structuredClone(sample);
    broken.materials[0] = { ...broken.materials[0], part: 'hologram' as never };
    expect(validateAssetManifest(broken).join('\n')).toContain('materials/0.part');
  });

  it('拒绝重复 LOD 层级', () => {
    const broken = structuredClone(sample);
    broken.lods = [broken.lods[0], { ...broken.lods[0], file: 'other.glb' }];
    expect(validateAssetManifest(broken).join('\n')).toContain('level 0 重复');
  });

  it('拒绝新 S 级资产缺少 L1/L2', () => {
    const broken = structuredClone(sample);
    broken.legacy = false;
    delete broken.notes;
    broken.materials = broken.materials.map((material) => ({
      ...material,
      name: `mat-shushu-hall-${material.part === 'other' ? 'trim' : material.part}`,
    }));
    expect(validateAssetManifest(broken).join('\n')).toContain('必须提供 level 1');
  });

  it('拒绝 L1 超过 L0 的 50%', () => {
    const broken = structuredClone(sample);
    broken.legacy = false;
    delete broken.notes;
    broken.materials = [{ name: 'mat-shushu-hall-wall', part: 'wall', textureMaxPx: 1024 }];
    broken.lods = [
      { level: 0, file: 'main-hall.glb', triangles: 6000 },
      { level: 1, file: 'main-hall-lod1.glb', triangles: 4000 },
      { level: 2, file: 'main-hall-lod2.glb', triangles: 1000 },
    ];
    expect(validateAssetManifest(broken).join('\n')).toContain('L1 三角面');
  });

  it('拒绝 procedural 碰撞缺少占地', () => {
    const broken = structuredClone(sample);
    broken.collision = { mode: 'procedural', heightM: 15, passableEntrance: true };
    expect(validateAssetManifest(broken).join('\n')).toContain('collision.footprintM');
  });

  it('拒绝 legacy 资产不写豁免原因', () => {
    const broken = structuredClone(sample);
    delete broken.notes;
    expect(validateAssetManifest(broken).join('\n')).toContain('notes');
  });
});

/**
 * 资产清单（Phase 0 P0.5）：把「新资产怎么入库」固化成可校验的元数据。
 *
 * <p>每份 GLB 配一份 `asset-manifests/<nodeKey>.json`，记录来源、单位、UV、
 * 材质、LOD 与碰撞口径。存量资产用 `legacy: true` 豁免命名/LOD 数量要求，
 * 但仍须让清单与磁盘上的 GLB 对得上（材质名、三角面、体积）。</p>
 *
 * <p>规范正文见 `docs/specs/asset-spec.md`；本文件只做机器可执行的自洽校验，
 * 与 GLB 实物的对账由 `asset-manifest.test.ts` 完成。</p>
 */

/** 允许的材质部件 */
export const ASSET_MATERIAL_PARTS = [
  'wall',
  'roof',
  'wood',
  'metal',
  'stone',
  'cloth',
  'glass',
  'water',
  'emissive',
  'trim',
  'other',
] as const;

/** 碰撞导出方式 */
export const ASSET_COLLISION_MODES = ['procedural', 'embedded'] as const;

/** 材质部件 */
export type AssetMaterialPart = (typeof ASSET_MATERIAL_PARTS)[number];

/** 碰撞方式 */
export type AssetCollisionMode = (typeof ASSET_COLLISION_MODES)[number];

/** 一份 LOD */
export interface AssetLod {
  level: number;
  file: string;
  triangles: number;
}

/** 一条材质定义 */
export interface AssetMaterialSpec {
  name: string;
  part: AssetMaterialPart;
  textureMaxPx: number;
}

/** 资产来源 */
export interface AssetSource {
  tool: string;
  file: string;
  license: string;
}

/** 单位口径 */
export interface AssetUnitSpec {
  scale: number;
  up: '+Y';
  origin: 'footprint-center';
  groundAtY: 0;
}

/** UV 口径 */
export interface AssetUvSpec {
  perMeter: boolean;
  texelDensityPxPerM: number;
}

/** 碰撞口径 */
export interface AssetCollisionSpec {
  mode: AssetCollisionMode;
  footprintM?: { width: number; depth: number };
  heightM?: number;
  passableEntrance?: boolean;
  collisionNodes?: string[];
}

/** 资产清单 */
export interface AssetManifest {
  schemaVersion: 1;
  nodeKey: string;
  zone: 'royal' | 'inner' | 'outer' | 'outside';
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  legacy?: boolean;
  source: AssetSource;
  units: AssetUnitSpec;
  uv: AssetUvSpec;
  materials: AssetMaterialSpec[];
  lods: AssetLod[];
  collision: AssetCollisionSpec;
  notes?: string;
}

/** 各分级必须提供的 LOD 层级（仅非 legacy 资产强制） */
const REQUIRED_LOD_LEVELS: Record<AssetManifest['grade'], number[]> = {
  S: [0, 1, 2],
  A: [0, 1, 2],
  B: [0, 1],
  C: [0, 1],
  D: [0],
};

/** 新资产材质命名：mat-<nodeKey>-<part> */
const MATERIAL_NAME_PATTERN =
  /^mat-[a-z0-9]+(?:-[a-z0-9]+)*-(wall|roof|wood|metal|stone|cloth|glass|water|emissive|trim)$/;

/**
 * 校验单份资产清单的自洽性。
 *
 * @param data 待校验数据
 * @returns 错误列表；空数组表示通过
 */
export function validateAssetManifest(data: unknown): string[] {
  if (!data || typeof data !== 'object') {
    return ['manifest: 必须是对象'];
  }
  const manifest = data as AssetManifest;
  const errors: string[] = [];

  if (manifest.schemaVersion !== 1) {
    errors.push('schemaVersion: 必须为 1');
  }
  if (!isNonEmpty(manifest.nodeKey)) {
    errors.push('nodeKey: 不能为空');
  }
  if (!['royal', 'inner', 'outer', 'outside'].includes(manifest.zone)) {
    errors.push('zone: 必须是 royal/inner/outer/outside');
  }
  if (!['S', 'A', 'B', 'C', 'D'].includes(manifest.grade)) {
    errors.push('grade: 必须是 S/A/B/C/D');
  }
  if (manifest.legacy === true && !isNonEmpty(manifest.notes)) {
    errors.push('notes: legacy 资产必须说明豁免原因');
  }

  errors.push(...validateSource(manifest.source));
  errors.push(...validateUnits(manifest.units));
  errors.push(...validateUv(manifest.uv));
  errors.push(...validateMaterials(manifest));
  errors.push(...validateLods(manifest));
  errors.push(...validateCollision(manifest.collision));
  return errors;
}

/**
 * 校验来源
 *
 * @param source 来源
 * @returns 错误
 */
function validateSource(source: AssetSource | undefined): string[] {
  if (!source) {
    return ['source: 缺失'];
  }
  const errors: string[] = [];
  for (const key of ['tool', 'file', 'license'] as const) {
    if (!isNonEmpty(source[key])) {
      errors.push(`source.${key}: 不能为空`);
    }
  }
  return errors;
}

/**
 * 校验单位口径：1 unit = 1m、+Y 向上、原点在占地中心、地面 y=0
 *
 * @param units 单位
 * @returns 错误
 */
function validateUnits(units: AssetUnitSpec | undefined): string[] {
  if (!units) {
    return ['units: 缺失'];
  }
  const errors: string[] = [];
  if (units.scale !== 1) {
    errors.push('units.scale: 必须为 1（1 unit = 1m）');
  }
  if (units.up !== '+Y') {
    errors.push('units.up: 必须为 +Y');
  }
  if (units.origin !== 'footprint-center') {
    errors.push('units.origin: 必须为 footprint-center');
  }
  if (units.groundAtY !== 0) {
    errors.push('units.groundAtY: 必须为 0');
  }
  return errors;
}

/**
 * 校验 UV 口径
 *
 * @param uv UV
 * @returns 错误
 */
function validateUv(uv: AssetUvSpec | undefined): string[] {
  if (!uv) {
    return ['uv: 缺失'];
  }
  const errors: string[] = [];
  if (uv.perMeter !== true) {
    errors.push('uv.perMeter: 必须为 true（按米展 UV）');
  }
  if (!inRange(uv.texelDensityPxPerM, 64, 1024)) {
    errors.push('uv.texelDensityPxPerM: 必须在 64–1024 之间');
  }
  return errors;
}

/**
 * 校验材质：新资产强制命名规范，legacy 资产只做结构校验
 *
 * @param manifest 清单
 * @returns 错误
 */
function validateMaterials(manifest: AssetManifest): string[] {
  if (!Array.isArray(manifest.materials) || manifest.materials.length === 0) {
    return ['materials: 至少一条'];
  }
  const errors: string[] = [];
  const names = new Set<string>();
  manifest.materials.forEach((material, index) => {
    const label = `materials/${index}`;
    if (!isNonEmpty(material.name)) {
      errors.push(`${label}.name: 不能为空`);
    } else if (names.has(material.name)) {
      errors.push(`${label}.name: "${material.name}" 重复`);
    } else {
      names.add(material.name);
    }
    if (!ASSET_MATERIAL_PARTS.includes(material.part)) {
      errors.push(`${label}.part: 不在允许枚举内`);
    }
    if (!isPowerOfTwo(material.textureMaxPx) || material.textureMaxPx > 2048) {
      errors.push(`${label}.textureMaxPx: 必须是 ≤2048 的 2 的幂`);
    }
    if (!manifest.legacy) {
      if (!MATERIAL_NAME_PATTERN.test(material.name)) {
        errors.push(`${label}.name: 新资产必须命名为 mat-<nodeKey>-<part>`);
      } else if (!material.name.endsWith(`-${material.part}`)) {
        errors.push(`${label}.name: 后缀必须与 part "${material.part}" 一致`);
      }
    }
  });
  return errors;
}

/**
 * 校验 LOD：0 级必填、层级唯一且递减；新资产按分级补足层数
 *
 * @param manifest 清单
 * @returns 错误
 */
function validateLods(manifest: AssetManifest): string[] {
  if (!Array.isArray(manifest.lods) || manifest.lods.length === 0) {
    return ['lods: 至少一个'];
  }
  const errors: string[] = [];
  const levels = new Set<number>();
  const sorted = [...manifest.lods].sort((a, b) => a.level - b.level);
  for (const lod of sorted) {
    if (!Number.isInteger(lod.level) || lod.level < 0) {
      errors.push(`lods[${lod.level}]: level 必须是非负整数`);
    } else if (levels.has(lod.level)) {
      errors.push(`lods: level ${lod.level} 重复`);
    } else {
      levels.add(lod.level);
    }
    if (!isNonEmpty(lod.file) || !lod.file.endsWith('.glb')) {
      errors.push(`lods[${lod.level}].file: 必须是 .glb 文件`);
    }
    if (!isPositive(lod.triangles)) {
      errors.push(`lods[${lod.level}].triangles: 必须为正数`);
    }
  }
  if (!levels.has(0)) {
    errors.push('lods: 必须包含 level 0');
  }
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].triangles >= sorted[i - 1].triangles) {
      errors.push(`lods: level ${sorted[i].level} 的三角面必须少于 level ${sorted[i - 1].level}`);
    }
  }
  const lod0 = sorted.find((lod) => lod.level === 0);
  if (lod0) {
    for (const lod of sorted) {
      if (lod.level === 1 && lod.triangles > lod0.triangles * 0.5) {
        errors.push('lods: L1 三角面必须 ≤ L0 的 50%');
      }
      if (lod.level === 2 && lod.triangles > lod0.triangles * 0.2) {
        errors.push('lods: L2 三角面必须 ≤ L0 的 20%');
      }
    }
  }
  if (!manifest.legacy) {
    for (const required of REQUIRED_LOD_LEVELS[manifest.grade]) {
      if (!levels.has(required)) {
        errors.push(`lods: ${manifest.grade} 级必须提供 level ${required}`);
      }
    }
  }
  return errors;
}

/**
 * 校验碰撞导出
 *
 * @param collision 碰撞
 * @returns 错误
 */
function validateCollision(collision: AssetCollisionSpec | undefined): string[] {
  if (!collision) {
    return ['collision: 缺失'];
  }
  const errors: string[] = [];
  if (!ASSET_COLLISION_MODES.includes(collision.mode)) {
    errors.push('collision.mode: 必须是 procedural/embedded');
    return errors;
  }
  if (collision.mode === 'procedural') {
    if (!isPositive(collision.footprintM?.width) || !isPositive(collision.footprintM?.depth)) {
      errors.push('collision.footprintM: procedural 模式必须给出宽深');
    }
    if (!isPositive(collision.heightM)) {
      errors.push('collision.heightM: procedural 模式必须给出高度');
    }
    if (collision.passableEntrance !== true) {
      errors.push('collision.passableEntrance: 入口必须可通行');
    }
  } else {
    const nodes = collision.collisionNodes ?? [];
    if (nodes.length === 0 || nodes.some((node) => !node.startsWith('COL_'))) {
      errors.push('collision.collisionNodes: embedded 模式必须列出 COL_ 前缀节点');
    }
  }
  return errors;
}

/**
 * 非空字符串
 *
 * @param value 值
 * @returns 非空返回 true
 */
function isNonEmpty(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * 正数
 *
 * @param value 值
 * @returns 正数返回 true
 */
function isPositive(value: unknown): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

/**
 * 区间
 *
 * @param value 值
 * @param min 最小值
 * @param max 最大值
 * @returns 在区间内返回 true
 */
function inRange(value: number, min: number, max: number): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}

/**
 * 是否为 2 的幂
 *
 * @param value 值
 * @returns 是返回 true
 */
function isPowerOfTwo(value: number): boolean {
  return Number.isInteger(value) && value > 0 && (value & (value - 1)) === 0;
}

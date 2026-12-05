/**
 * 性能预算（Phase 0 P0.4）：把「多快算合格」固化成机器可读口径。
 *
 * <p>两套档位：</p>
 * <ul>
 *   <li><b>gate</b>：当前 CI / 开发机可实跑（Intel HD 630、1440×900、autoTune），
 *       由 `e2e/tools/world-perf-gate.mjs` 断言，防回归；</li>
 *   <li><b>product</b>：桌面产品验收线（1080p 中档、近三年独显/集显），
 *       Phase 5/6 在参考硬件上跑，当前机器不满足不代表代码退步。</li>
 * </ul>
 *
 * <p>资产体积由 Vitest 用例逐文件断言；内景 DC/三角面、进殿耗时与首屏可交互
 * 复用 `window.__bwwPerf()` / `window.__bwwScene()` 探针，接入对应 e2e 时按本文件取值。</p>
 */

import budget from './performance-budget.json';

/** 测量档位：机器、视口与画质前提 */
export interface PerformanceProfile {
  name: string;
  gpu: string;
  viewport: string;
  quality: string;
  autoTune: boolean;
}

/** 一组城池指标上限 */
export interface CityMetricsBudget {
  drawCallsMax: number;
  trianglesMax: number;
  fpsMin: number;
}

/** 单座内景指标上限 */
export interface InteriorBudget {
  drawCallsMax: number;
  trianglesMax: number;
  enterToInteractiveMsMax: number;
}

/** GLB 资产体积上限 */
export interface AssetBudget {
  glbBytesMax: number;
  coreGlbBytesMax: number;
  coreModels: string[];
}

/** 首屏可交互上限 */
export interface FirstScreenBudget {
  interactiveMsMax: number;
}

/** 性能预算总表 */
export interface PerformanceBudget {
  schemaVersion: 1;
  profiles: {
    gate: PerformanceProfile;
    product: PerformanceProfile;
  };
  city: {
    gate: CityMetricsBudget;
    product: CityMetricsBudget;
  };
  interior: InteriorBudget;
  assets: AssetBudget;
  firstScreen: FirstScreenBudget;
}

/** 类型化的预算单例 */
export const PERFORMANCE_BUDGET = budget as PerformanceBudget;

/**
 * 校验预算文件自身是否自洽（阈值方向、档位关系、必填项）。
 *
 * @param data 待校验数据
 * @returns 错误列表；空数组表示通过
 */
export function validatePerformanceBudget(data: unknown): string[] {
  if (!data || typeof data !== 'object') {
    return ['budget: 必须是对象'];
  }
  const value = data as PerformanceBudget;
  const errors: string[] = [];
  if (value.schemaVersion !== 1) {
    errors.push('schemaVersion: 必须为 1');
  }
  for (const key of ['gate', 'product'] as const) {
    const profile = value.profiles?.[key];
    if (!profile?.name || !profile.gpu || !profile.viewport || !profile.quality) {
      errors.push(`profiles.${key}: 必须包含 name/gpu/viewport/quality`);
    }
  }
  const gate = value.city?.gate;
  const product = value.city?.product;
  if (!gate || !product) {
    errors.push('city: 缺少 gate 或 product 档位');
  } else {
    errors.push(...validateCityMetrics('city.gate', gate));
    errors.push(...validateCityMetrics('city.product', product));
    if (product.drawCallsMax > gate.drawCallsMax) {
      errors.push('city.product.drawCallsMax: 不应高于 gate 档（产品线更严）');
    }
    if (product.fpsMin < gate.fpsMin) {
      errors.push('city.product.fpsMin: 不应低于 gate 档（产品线更严）');
    }
    if (product.trianglesMax > gate.trianglesMax) {
      errors.push('city.product.trianglesMax: 不应高于 gate 档（产品线更严）');
    }
  }
  if (!value.interior) {
    errors.push('interior: 缺失');
  } else {
    if (!isPositive(value.interior.drawCallsMax)) {
      errors.push('interior.drawCallsMax: 必须为正数');
    }
    if (!isPositive(value.interior.trianglesMax)) {
      errors.push('interior.trianglesMax: 必须为正数');
    }
    if (!isPositive(value.interior.enterToInteractiveMsMax)) {
      errors.push('interior.enterToInteractiveMsMax: 必须为正数');
    }
  }
  if (!value.assets) {
    errors.push('assets: 缺失');
  } else {
    if (!isPositive(value.assets.glbBytesMax)) {
      errors.push('assets.glbBytesMax: 必须为正数');
    }
    if (!isPositive(value.assets.coreGlbBytesMax)) {
      errors.push('assets.coreGlbBytesMax: 必须为正数');
    }
    if (value.assets.coreGlbBytesMax < value.assets.glbBytesMax) {
      errors.push('assets.coreGlbBytesMax: 不应小于普通资产上限');
    }
    if (!Array.isArray(value.assets.coreModels) || value.assets.coreModels.length === 0) {
      errors.push('assets.coreModels: 至少列出一个核心资产');
    }
  }
  if (!isPositive(value.firstScreen?.interactiveMsMax)) {
    errors.push('firstScreen.interactiveMsMax: 必须为正数');
  }
  return errors;
}

/**
 * 取某个 GLB 的体积上限：核心模型用更高额度。
 *
 * @param fileName 模型文件名
 * @param assetBudget 资产预算，默认取单例
 * @returns 允许的最大字节数
 */
export function glbBudgetBytes(
  fileName: string,
  assetBudget: AssetBudget = PERFORMANCE_BUDGET.assets,
): number {
  return assetBudget.coreModels.includes(fileName) ? assetBudget.coreGlbBytesMax : assetBudget.glbBytesMax;
}

/**
 * 校验一组 GLB 文件是否在预算内。
 *
 * @param files 文件名与字节数
 * @param assetBudget 资产预算，默认取单例
 * @returns 超限列表；空数组表示通过
 */
export function validateGlbSizes(
  files: ReadonlyArray<{ name: string; bytes: number }>,
  assetBudget: AssetBudget = PERFORMANCE_BUDGET.assets,
): string[] {
  const errors: string[] = [];
  for (const file of files) {
    const limit = glbBudgetBytes(file.name, assetBudget);
    if (file.bytes > limit) {
      errors.push(
        `${file.name}: ${(file.bytes / 1024).toFixed(0)}KB 超过 ${(limit / 1024).toFixed(0)}KB`,
      );
    }
  }
  return errors;
}

/**
 * 校验一组城池指标
 *
 * @param label 档位名
 * @param metrics 指标
 * @returns 错误
 */
function validateCityMetrics(label: string, metrics: CityMetricsBudget): string[] {
  const errors: string[] = [];
  if (!isPositive(metrics.drawCallsMax)) {
    errors.push(`${label}.drawCallsMax: 必须为正数`);
  }
  if (!isPositive(metrics.trianglesMax)) {
    errors.push(`${label}.trianglesMax: 必须为正数`);
  }
  if (!isPositive(metrics.fpsMin)) {
    errors.push(`${label}.fpsMin: 必须为正数`);
  }
  return errors;
}

/**
 * 是否为正数
 *
 * @param value 任意值
 * @returns 正数返回 true
 */
function isPositive(value: unknown): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

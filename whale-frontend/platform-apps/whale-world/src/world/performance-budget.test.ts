import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  PERFORMANCE_BUDGET,
  glbBudgetBytes,
  validateGlbSizes,
  validatePerformanceBudget,
  type PerformanceBudget,
} from './performance-budget';

const MODELS_DIR = fileURLToPath(new URL('../../public/assets/models/', import.meta.url));

const glbFiles = readdirSync(MODELS_DIR)
  .filter((name) => name.endsWith('.glb'))
  .map((name) => ({ name, bytes: statSync(join(MODELS_DIR, name)).size }));

describe('performance-budget', () => {
  it('预算文件自洽', () => {
    expect(validatePerformanceBudget(PERFORMANCE_BUDGET)).toEqual([]);
  });

  it('产品线阈值不松于门禁档', () => {
    const { gate, product } = PERFORMANCE_BUDGET.city;
    expect(product.drawCallsMax).toBeLessThanOrEqual(gate.drawCallsMax);
    expect(product.trianglesMax).toBeLessThanOrEqual(gate.trianglesMax);
    expect(product.fpsMin).toBeGreaterThanOrEqual(gate.fpsMin);
  });

  it('全部 GLB 都在体积预算内', () => {
    expect(glbFiles.length).toBeGreaterThan(0);
    expect(validateGlbSizes(glbFiles)).toEqual([]);
  });

  it('核心模型享有更高体积额度', () => {
    const [core] = PERFORMANCE_BUDGET.assets.coreModels;
    expect(glbBudgetBytes(core)).toBe(PERFORMANCE_BUDGET.assets.coreGlbBytesMax);
    expect(glbBudgetBytes('unlisted.glb')).toBe(PERFORMANCE_BUDGET.assets.glbBytesMax);
  });

  it('拒绝不自洽的预算：负 fps', () => {
    const broken = structuredClone(PERFORMANCE_BUDGET) as PerformanceBudget;
    broken.city.gate.fpsMin = 0;
    expect(validatePerformanceBudget(broken).join('\n')).toContain('city.gate.fpsMin');
  });

  it('拒绝不自洽的预算：产品线比门禁更松', () => {
    const broken = structuredClone(PERFORMANCE_BUDGET) as PerformanceBudget;
    broken.city.product.drawCallsMax = broken.city.gate.drawCallsMax + 1;
    expect(validatePerformanceBudget(broken).join('\n')).toContain('city.product.drawCallsMax');
  });

  it('拒绝超限 GLB', () => {
    const errors = validateGlbSizes([{ name: 'main-hall.glb', bytes: 900 * 1024 }]);
    expect(errors.join('\n')).toContain('main-hall.glb');
  });
});

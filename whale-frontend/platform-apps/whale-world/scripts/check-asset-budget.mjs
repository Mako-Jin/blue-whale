#!/usr/bin/env node
/**
 * GLB 资产体积门禁（P0.4）。
 *
 * <p>逐个检查 `public/assets/models/*.glb` 是否超过 `performance-budget.json` 的
 * 单资产上限；核心模型（`assets.coreModels`）使用更高额度。Vitest 用例
 * `performance-budget.test.ts` 覆盖同一口径，本脚本用于本地快速排查。</p>
 *
 * <p>用法：`pnpm --filter whale-world check:assets`</p>
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WORLD_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const MODELS_DIR = join(WORLD_ROOT, 'public', 'assets', 'models');
const BUDGET_PATH = join(WORLD_ROOT, 'src', 'world', 'performance-budget.json');

const budget = JSON.parse(readFileSync(BUDGET_PATH, 'utf8')).assets;
const coreModels = new Set(budget.coreModels);
const errors = [];
let checked = 0;

for (const name of readdirSync(MODELS_DIR).filter((file) => file.endsWith('.glb')).sort()) {
  const bytes = statSync(join(MODELS_DIR, name)).size;
  const limit = coreModels.has(name) ? budget.coreGlbBytesMax : budget.glbBytesMax;
  checked++;
  if (bytes > limit) {
    errors.push(`${name}: ${(bytes / 1024).toFixed(0)}KB 超过 ${(limit / 1024).toFixed(0)}KB`);
  }
}

if (errors.length > 0) {
  console.error('ASSET-BUDGET-FAIL');
  for (const error of errors) {
    console.error(`  - ${error}`);
  }
  process.exit(1);
}

console.log(`ASSET-BUDGET-PASS (${checked} glb)`);

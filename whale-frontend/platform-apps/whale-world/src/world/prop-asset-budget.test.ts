import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { glbMaterialNames, glbTriangleCount } from './glb-triangles';
import { PERFORMANCE_BUDGET } from './performance-budget';
import { TREE_COUNT } from './vegetation';

/**
 * 实例化道具的面数预算（P5.3 第十九片）。
 *
 * <p>体积门禁放行了 tree.glb（11.8KB），但 429 面 × 620 株 = 266,000 面，一个道具就
 * 吃掉出生点视角 36% 的三角面。这条用例把「单件面数 × 实例数」钉在预算里：谁把
 * Blender 源重新导回高模，或者把树加量，这里先红，别等真机掉帧。</p>
 */

const MODELS = fileURLToPath(new URL('../../public/assets/models/', import.meta.url));
const read = (name: string): Uint8Array => readFileSync(MODELS + name);

describe('实例化道具的面数预算', () => {
  const prop = PERFORMANCE_BUDGET.assets.props.tree;

  it('tree.glb 单件面数在预算内', () => {
    if (!prop) throw new Error('预算里没有 assets.props.tree');
    const tris = glbTriangleCount(read('tree.glb'));
    expect(tris).toBeLessThanOrEqual(prop.trianglesMax);
    expect(tris).toBeGreaterThan(0);
  });

  it('树的实例数与代码常量和预算三方一致', () => {
    if (!prop) throw new Error('预算里没有 assets.props.tree');
    expect(prop.instances).toBe(TREE_COUNT);
  });

  it('单件 × 实例数在总量预算内', () => {
    if (!prop) throw new Error('预算里没有 assets.props.tree');
    const total = glbTriangleCount(read('tree.glb')) * TREE_COUNT;
    expect(total).toBeLessThanOrEqual(prop.totalTrianglesMax);
  });

  it('换装赖以分组的材质名没变', () => {
    // vegetation.ts 的 upgradeTreeModels 按材质名 trunk/leaf 分组换几何；
    // 名字变了不会报错，只会静默不换（树悄悄退回程序化圆锥）。
    expect(glbMaterialNames(read('tree.glb'))).toEqual(['trunk', 'leaf']);
  });
});

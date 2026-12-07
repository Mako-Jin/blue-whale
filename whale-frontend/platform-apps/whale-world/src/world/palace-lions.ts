/**
 * 殿前石狮（Phase 5.2 第十七片，自 city.ts 抽出，纳入类型检查）。
 *
 * <p>皇城主殿与八中枢配殿门前各一对，共 18 尊。纯装饰、不进碰撞：18 尊 ×364
 * 三角面按 stone / mane 两材质合批只占 2 个 draw call，比逐尊 add 便宜得多。</p>
 *
 * <p><b>两只不能忘的偏移：</b>狮子原点在地面，而殿前是 2.6 米高的台基——不抬
 * {@code 2.6 × scale} 就会整尊埋进台基里；横向落在殿门两侧 {@code w × 0.28}
 * 处再外扩 0.6 米，台阶才不会被挡住。</p>
 */

import * as THREE from 'three';
import { loadModelBatch } from './city-assets';
import { MAIN_HALL, SIDE_HALLS } from './layout';

/** 石狮 GLB（与殿宇同目录，由调用方给资产根路径） */
export const LION_MODEL_FILE = 'lion.glb';

/** 殿前台基高度：与 `createPalace` 的 baseH 同构，改一处必须同步另一处 */
const PALACE_BASE_H = 2.6;

/** 落位所需的一殿参数（世界位姿 + 殿身尺寸 + 缩放） */
export interface LionHall {
  x: number;
  z: number;
  yaw: number;
  scale: number;
  /** 殿身进深与面宽（米） */
  d: number;
  w: number;
}

/** 参与摆狮的殿：皇城主殿 + 八中枢配殿 */
export const LION_HALLS: LionHall[] = [MAIN_HALL, ...SIDE_HALLS];

/**
 * 算出全部石狮的世界矩阵（一殿一对，左为 -x 侧）。
 *
 * <p>纯函数：只做矩阵运算，不碰场景与资产，便于在 node 环境验算偏移。</p>
 */
export function lionMatrices(halls: LionHall[] = LION_HALLS): THREE.Matrix4[] {
  const out: THREE.Matrix4[] = [];
  for (const hall of halls) {
    const door = (hall.d / 2) * hall.scale + 1.5;
    for (const side of [-1, 1]) {
      const local = new THREE.Matrix4()
        .makeScale(hall.scale, hall.scale, hall.scale)
        .setPosition(
          side * (hall.w * 0.28 * hall.scale + 0.6),
          PALACE_BASE_H * hall.scale,
          door,
        );
      out.push(
        new THREE.Matrix4()
          .makeRotationY(hall.yaw)
          .setPosition(hall.x, 0, hall.z)
          .multiply(local),
      );
    }
  }
  return out;
}

export interface PalaceLionsOptions {
  /** 挂载父级：与殿宇同组，随后一起被换模 / 合批策略覆盖 */
  palaceGroup: THREE.Object3D;
  /** 资产根路径（BASE_URL 去掉尾斜杠） */
  modelBase: string;
}

/**
 * 把石狮 GLB 批量挂到殿前。
 *
 * <p>low 档（软渲染 e2e）不调用：GLB 加载在 SwiftShader 下只添等待，画面断言
 * 也不依赖这 18 尊。加载失败由 {@code loadModelBatch} 静默兜底，殿照样在。</p>
 */
export function mountPalaceLions(options: PalaceLionsOptions): void {
  const entries = lionMatrices().map((matrix) => ({ matrix }));
  loadModelBatch(`${options.modelBase}/${LION_MODEL_FILE}`, entries, options.palaceGroup);
}

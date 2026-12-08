/**
 * 换季染色（P5.2 第五十四片）：把「这一季」落到树冠与地面颜色上。
 *
 * <p>八行循环，但有两处不写就会静默出错：</p>
 *
 * <ol>
 *   <li><b>`instanceColor.needsUpdate` 必须显式置脏</b>。`setColorAt` 只改 CPU 侧的实例色数组，
 *       不会自动上传 GPU；漏了这一行，树冠会永久停在**第一次上传**的那个季候色上——
 *       换季时地面黄了、树还是绿的，谁看都觉得"怪"但说不清哪怪。</li>
 *   <li><b>`instanceColor` 可能还是 null</b>。three 的 `InstancedMesh` 要到第一次 `setColorAt`
 *       才惰性建这个属性；首次进城的 `applySeason()` 正好跑在"还没染过色"的时刻。
 *       这里用可选判断，顺序反过来（先读后染）首次进城就会抛。</li>
 * </ol>
 *
 * <p>颜色算法本身（`crownColor` 的确定性抖动、四季地面色表）在 `climate.ts` 里是纯函数、有单测；
 * 这一层只负责"把算出来的颜色搬到对象上，并记得告诉 GPU"。</p>
 */

import type * as THREE from 'three';
import { crownColor, SEASON_GROUND_TINT } from './climate';

/** 树冠层：普通网格数组 + 实例色写入，够本模块用 */
export interface SeasonCrowns {
  /** 实例数（每棵树一个） */
  count: number;
  setColorAt: (index: number, color: THREE.Color) => void;
  /** three 惰性创建；还没染过色时为 null */
  instanceColor: { needsUpdate: boolean } | null;
}

/** 植被：每季候的树冠基色 + 树冠实例 */
export interface SeasonGardens {
  colorSeason: THREE.Color[];
  crowns: SeasonCrowns;
}

/** 地面：只需要能改材质基色 */
export interface SeasonGround {
  material: { color: { setHex: (hex: number) => unknown } };
}

export interface SeasonTintDeps {
  /** 当前季候（0 春 / 1 夏 / 2 秋 / 3 冬）；取函数是因为它会变 */
  season: () => number;
  gardens: SeasonGardens;
  ground: SeasonGround;
  /**
   * 复用的临时色。
   *
   * <p>一帧要染几百棵树，每次 `new Color()` 会把 GC 压力堆在换季那一帧上；
   * 调用方传一个常驻对象进来即可。</p>
   */
  scratch: THREE.Color;
}

/**
 * 装一次「按当前季候重染」的动作。
 *
 * <p>返回的函数可以反复调用：换季时调一次即可，不必逐帧跑（颜色不会自己变）。</p>
 */
export function createSeasonTint(deps: SeasonTintDeps): () => void {
  const { season, gardens, ground, scratch } = deps;

  return () => {
    const at = season();
    // 季候越界（比如存档里写了 9）时退到春季，总比把 undefined 塞进 Color 里炸掉好
    const base = gardens.colorSeason[at] ?? gardens.colorSeason[0];
    const { crowns } = gardens;

    for (let i = 0; i < crowns.count; i += 1) {
      crownColor(base, i, scratch);
      crowns.setColorAt(i, scratch);
    }
    /* 必须显式置脏：setColorAt 只改 CPU 侧数组，不上传 GPU。漏了这行，
       树冠会停在第一次上传的季候色上——换季只有地面变色。 */
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;

    ground.material.color.setHex(SEASON_GROUND_TINT[at] ?? SEASON_GROUND_TINT[0]);
  };
}

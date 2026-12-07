/**
 * 城区声景分区状态机（P5.2 第 34 片，从 `city.ts` 主循环内联块抽出）。
 *
 * <p>把「按玩家位置给三区权重」升级为带状态的一层：权重每帧都要刷新（交叉淡化），
 * 而「进皇城敲一次钟」是一次性事件——只有**从非皇城跨进皇城**那一刻才敲，站在皇城
 * 里每帧都敲会把钟声叠成噪音。区分「每帧动作」与「边沿动作」是这个小模块的全部职责，
 * 放进主循环会与其它逐帧逻辑混在一起，既看不出来也测不到。</p>
 *
 * <p>已知行为（拆分前一致，勿在重构中「顺手改好」）：进殿期间不更新，因此出殿时若
 * 仍在皇城，不会重新敲钟——玩家没有离开皇城，本来也不该再敲。</p>
 */

import { cityZoneMix, dominantCityZone, type CityZone, type CityZoneMix } from './city-soundscape';

/** 声景应用端口：只依赖「设置权重」与「敲钟」两个动作，便于单测替身 */
export interface CityAudioSink {
  /** 交叉淡化到给定三区权重 */
  setCityZone(mix: CityZoneMix): void;
  /** 入皇城钟声 */
  toll(): void;
}

export interface CityAudioZone {
  /** 逐帧推进：刷新权重，并在跨入皇城的那一帧敲钟 */
  update(): void;
  /** 当前主分区（进皇城判定依据，供测试与调试读取） */
  zone(): CityZone;
}

/**
 * 创建城区声景分区状态机。
 *
 * @param sink  声景应用端口（`audio.ts`）
 * @param posOf 取玩家世界坐标
 * @returns 状态机句柄
 */
export function createCityAudioZone(
  sink: CityAudioSink,
  posOf: () => { x: number; z: number },
): CityAudioZone {
  /* 初值取外城：玩家从城外御道入场，第一次进城池该有一次分区切换 */
  let zone: CityZone = 'outer';

  return {
    update() {
      const { x, z } = posOf();
      const mix = cityZoneMix(x, z);
      sink.setCityZone(mix);
      const next = dominantCityZone(mix);
      if (next === 'royal' && zone !== 'royal') {
        sink.toll();
      }
      zone = next;
    },
    zone() {
      return zone;
    },
  };
}

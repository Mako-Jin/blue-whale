/**
 * 参观邻居农庄时的交互口径（纯函数，无 Three / DOM 依赖，可直接单测）。
 *
 * <p>参观模式只复用菜畦的只读状态：成熟可偷、生长中可帮浇、已帮浇或空地
 * 只能看看。真正的写操作与限额由服务端裁决，这里只回答「按 E 该做什么」。</p>
 */

import { ct } from './city-terms';
import { cropOf } from './farm-crops';
import { growthOf, type PlotState } from './farm-plots';

/** 参观时一块菜畦可执行的动作 */
export type VisitAction = 'water' | 'steal' | 'wait' | 'look';

/**
 * 判定参观时菜畦的动作。
 *
 * @param plot 对方菜畦状态（来自围观接口）
 * @param now 当前时间
 * @param season 对方农场季节
 * @returns 帮浇 / 偷菜 / 等待 / 看看
 */
export function visitActionOf(plot: PlotState, now: number, season: number): VisitAction {
  if (!plot.cropId) return 'look';
  if (growthOf(plot, now, season).stage === 'ripe') return 'steal';
  if (plot.helpedWatered) return 'wait';
  return 'water';
}

/**
 * 参观时的交互提示（题名 + 动作，均已过词表）。
 *
 * @param plot 对方菜畦状态
 * @param now 当前时间
 * @param season 对方农场季节
 * @returns 提示文案；菜畦不存在时为 null
 */
export function visitHintOf(
  plot: PlotState | undefined,
  now: number,
  season: number,
): { title: string; action: string } | null {
  if (!plot) return null;
  const crop = cropOf(plot.cropId);
  const action = visitActionOf(plot, now, season);
  const verb =
    action === 'water'
      ? ct('帮忙浇水')
      : action === 'steal'
        ? ct('偷菜')
        : action === 'wait'
          ? ct('已帮浇')
          : ct('看看');
  return { title: crop ? ct(crop.zh) : ct('菜畦'), action: verb };
}

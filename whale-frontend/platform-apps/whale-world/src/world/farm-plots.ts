/**
 * 菜畦状态机（纯函数，无 Three / DOM 依赖，可直接单测）。
 *
 * <p>一块地只有三种状态：空、已种（未熟）、可收。生长进度由「种下的绝对时间」
 * 与当前时间差推出来，不靠每帧累加——关掉页面、切到后台、离线一会儿都照长。</p>
 */

import { cropOf, seasonFactor, type CropDef } from './farm-crops';
import { FARM_PLOT_POSITIONS } from './farm-layout';

/** 菜畦数量：与布局表同源，避免两处各写 32 */
export const FARM_PLOT_COUNT = FARM_PLOT_POSITIONS.length;

export interface PlotState {
  cropId: string | null;
  /** 种下的时间戳（ms）；空地为 0 */
  plantedAt: number;
  /** 浇水时间戳（ms）；未浇水为 null */
  wateredAt: number | null;
  /** 服务端模式下直接给出的苗情阶段（优先于本地时间推算） */
  serverStage?: PlotStage;
  /** 服务端模式下直接给出的生长进度 0..1 */
  serverProgress?: number;
  /** 服务端模式下是否因非当季停长 */
  serverPaused?: boolean;
  /** 服务端模式下本轮种植是否已被访客帮浇 */
  helpedWatered?: boolean;
  /** 服务端模式下本轮种植累计被偷份数（围观/主人收获扣减用） */
  stolenAmount?: number;
}

export type PlotStage = 'empty' | 'seed' | 'sprout' | 'ripe';

export interface PlotGrowth {
  stage: PlotStage;
  /** 0..1，成熟为 1；空地恒 0 */
  progress: number;
  /** 本季停长（非适种季） */
  paused: boolean;
}

/** 一块空地 */
export function emptyPlot(): PlotState {
  return { cropId: null, plantedAt: 0, wateredAt: null };
}

/** 32 块空地 */
export function emptyPlots(): PlotState[] {
  return Array.from({ length: FARM_PLOT_COUNT }, emptyPlot);
}

/**
 * 把任意来源（本地存档 / 旧版本）的地块数组规整成 32 块。
 *
 * <p>长度不足补空地、超出截断、非法作物 id 当空地，损坏不抛错。</p>
 */
export function normalizePlots(raw: unknown): PlotState[] {
  const out = emptyPlots();
  if (!Array.isArray(raw)) return out;
  for (let i = 0; i < Math.min(out.length, raw.length); i += 1) {
    const item = raw[i] as Partial<PlotState> | null;
    if (!item || typeof item !== 'object') continue;
    const cropId = typeof item.cropId === 'string' && cropOf(item.cropId) ? item.cropId : null;
    if (!cropId) continue;
    const plantedAt = Number(item.plantedAt);
    const wateredAt = item.wateredAt === null ? null : Number(item.wateredAt);
    if (!Number.isFinite(plantedAt) || plantedAt <= 0) continue;
    out[i] = {
      cropId,
      plantedAt,
      wateredAt: Number.isFinite(wateredAt) ? wateredAt : null,
    };
  }
  return out;
}

/** 一块地当前的生长状态 */
export function growthOf(plot: PlotState, now: number, season: number): PlotGrowth {
  const crop = cropOf(plot.cropId);
  if (!crop) return { stage: 'empty', progress: 0, paused: false };
  if (plot.serverStage) {
    return {
      stage: plot.serverStage,
      progress: Math.max(0, Math.min(1, plot.serverProgress ?? 0)),
      paused: plot.serverPaused ?? false,
    };
  }
  const factor = seasonFactor(crop, season);
  const growMs = crop.growMs * (plot.wateredAt ? 1 - crop.waterBoost : 1);
  const elapsed = Math.max(0, now - plot.plantedAt) * factor;
  const progress = growMs > 0 ? Math.min(1, elapsed / growMs) : 1;
  const stage: PlotStage = progress >= 1 ? 'ripe' : progress < 0.3 ? 'seed' : 'sprout';
  return { stage, progress, paused: factor === 0 };
}

/** 播下一种作物 */
export function plantPlot(plot: PlotState, cropId: string, now: number): PlotState {
  if (plot.cropId || !cropOf(cropId)) return plot;
  return { cropId, plantedAt: now, wateredAt: null };
}

/** 浇一次水；已浇水、已成熟或空地不改 */
export function waterPlot(plot: PlotState, now: number, season: number): PlotState {
  if (!plot.cropId || plot.wateredAt !== null) return plot;
  if (growthOf(plot, now, season).stage === 'ripe') return plot;
  return { ...plot, wateredAt: now };
}

/** 收获结果 */
export interface HarvestResult {
  plot: PlotState;
  crop: CropDef;
  amount: number;
}

/** 收获一茬；未成熟返回 null */
export function harvestPlot(plot: PlotState, now: number, season: number): HarvestResult | null {
  const crop = cropOf(plot.cropId);
  if (!crop) return null;
  if (growthOf(plot, now, season).stage !== 'ripe') return null;
  return { plot: emptyPlot(), crop, amount: crop.yield };
}

/** E 键该做什么：空地播种、已种未浇浇水、成熟收获、其余等待 */
export type PlotAction = 'plant' | 'water' | 'wait' | 'harvest';

export function plotActionOf(plot: PlotState, now: number, season: number): PlotAction {
  if (!plot.cropId) return 'plant';
  const growth = growthOf(plot, now, season);
  if (growth.stage === 'ripe') return 'harvest';
  if (plot.wateredAt === null) return 'water';
  return 'wait';
}

// 图表注册表：类型元数据、聚合白名单、色板与槽位解析
//
// 新增图表 = 加一条 CHART_DEFINITIONS 记录 + buildOption 中一个分支，渲染核心不变。
// 槽位数量上下限与后端 ChartType 保持一致：前端先挡一次，后端仍是最终裁决。

import type { AggregateCode, Chart, ChartMeasure, ChartSlot, ChartStyle } from '../api/bi';
import type { MessageKey, Translate } from '../i18n';

/** 渲染方式：ECharts / 表格 / 指标卡 / 进度排行 */
export type ChartRenderMode = 'echarts' | 'table' | 'metric' | 'progress';

/** 图表类型定义 */
export interface ChartDefinition {
  type: string;
  labelKey: MessageKey;
  minDimensions: number;
  maxDimensions: number;
  minMeasures: number;
  maxMeasures: number;
  render: ChartRenderMode;
}

/** 14 个图表组件（顺序与方案 §7.1 注册表一致） */
export const CHART_DEFINITIONS: ChartDefinition[] = [
  {
    type: 'line',
    labelKey: 'chart.typeLine',
    minDimensions: 0,
    maxDimensions: 3,
    minMeasures: 1,
    maxMeasures: 5,
    render: 'echarts',
  },
  {
    type: 'bar',
    labelKey: 'chart.typeBar',
    minDimensions: 0,
    maxDimensions: 3,
    minMeasures: 1,
    maxMeasures: 5,
    render: 'echarts',
  },
  {
    type: 'stackedBar',
    labelKey: 'chart.typeStackedBar',
    minDimensions: 1,
    maxDimensions: 3,
    minMeasures: 1,
    maxMeasures: 5,
    render: 'echarts',
  },
  {
    type: 'pie',
    labelKey: 'chart.typePie',
    minDimensions: 1,
    maxDimensions: 1,
    minMeasures: 1,
    maxMeasures: 2,
    render: 'echarts',
  },
  {
    type: 'donut',
    labelKey: 'chart.typeDonut',
    minDimensions: 1,
    maxDimensions: 1,
    minMeasures: 1,
    maxMeasures: 2,
    render: 'echarts',
  },
  {
    type: 'scatter',
    labelKey: 'chart.typeScatter',
    minDimensions: 0,
    maxDimensions: 3,
    minMeasures: 1,
    maxMeasures: 3,
    render: 'echarts',
  },
  {
    type: 'radar',
    labelKey: 'chart.typeRadar',
    minDimensions: 1,
    maxDimensions: 1,
    minMeasures: 1,
    maxMeasures: 6,
    render: 'echarts',
  },
  {
    type: 'funnel',
    labelKey: 'chart.typeFunnel',
    minDimensions: 1,
    maxDimensions: 1,
    minMeasures: 1,
    maxMeasures: 2,
    render: 'echarts',
  },
  {
    type: 'gauge',
    labelKey: 'chart.typeGauge',
    minDimensions: 0,
    maxDimensions: 0,
    minMeasures: 1,
    maxMeasures: 1,
    render: 'echarts',
  },
  {
    type: 'heatmap',
    labelKey: 'chart.typeHeatmap',
    minDimensions: 2,
    maxDimensions: 2,
    minMeasures: 1,
    maxMeasures: 2,
    render: 'echarts',
  },
  {
    type: 'map',
    labelKey: 'chart.typeMap',
    minDimensions: 1,
    maxDimensions: 1,
    minMeasures: 1,
    maxMeasures: 2,
    render: 'echarts',
  },
  {
    type: 'table',
    labelKey: 'chart.typeTable',
    minDimensions: 0,
    maxDimensions: 5,
    minMeasures: 0,
    maxMeasures: 6,
    render: 'table',
  },
  {
    type: 'metric',
    labelKey: 'chart.typeMetric',
    minDimensions: 0,
    maxDimensions: 0,
    minMeasures: 1,
    maxMeasures: 1,
    render: 'metric',
  },
  {
    type: 'progress',
    labelKey: 'chart.typeProgress',
    minDimensions: 1,
    maxDimensions: 1,
    minMeasures: 1,
    maxMeasures: 1,
    render: 'progress',
  },
];

/** 默认图表类型 */
export const DEFAULT_CHART_TYPE = 'bar';

/** 聚合白名单 */
export const AGGREGATES: Array<{ value: AggregateCode; labelKey: MessageKey }> = [
  { value: 'SUM', labelKey: 'chart.aggSum' },
  { value: 'AVG', labelKey: 'chart.aggAvg' },
  { value: 'COUNT', labelKey: 'chart.aggCount' },
  { value: 'COUNT_DISTINCT', labelKey: 'chart.aggCountDistinct' },
  { value: 'MAX', labelKey: 'chart.aggMax' },
  { value: 'MIN', labelKey: 'chart.aggMin' },
];

/** 色板（与平台 --viz-series-1..8 同源顺序） */
export const PALETTES: Array<{ value: string; labelKey: MessageKey; colors: string[] }> = [
  {
    value: 'default',
    labelKey: 'chart.paletteDefault',
    colors: [
      '#1677ff',
      '#13c2c2',
      '#52c41a',
      '#faad14',
      '#fa541c',
      '#722ed1',
      '#eb2f96',
      '#2f54eb',
    ],
  },
  {
    value: 'warm',
    labelKey: 'chart.paletteWarm',
    colors: [
      '#d4380d',
      '#fa541c',
      '#fa8c16',
      '#faad14',
      '#fadb14',
      '#d4b106',
      '#ad6800',
      '#874d00',
    ],
  },
  {
    value: 'cool',
    labelKey: 'chart.paletteCool',
    colors: [
      '#08979c',
      '#13c2c2',
      '#36cfc9',
      '#5cdbd3',
      '#69c0ff',
      '#40a9ff',
      '#1890ff',
      '#096dd9',
    ],
  },
];

/** 按类型取定义 */
export function definitionOf(type?: string | null): ChartDefinition {
  return CHART_DEFINITIONS.find((item) => item.type === type) ?? CHART_DEFINITIONS[1];
}

/** 按色板名取颜色，未知色板回落默认 */
export function paletteColors(name?: string): string[] {
  return (PALETTES.find((item) => item.value === name) ?? PALETTES[0]).colors;
}

/** 根据样式中的颜色反推色板名（编辑回填） */
export function paletteNameOf(style: ChartStyle): string {
  if (!style.palette || style.palette.length === 0) {
    return PALETTES[0].value;
  }
  const matched = PALETTES.find((item) => item.colors[0] === style.palette?.[0]);
  return matched?.value ?? PALETTES[0].value;
}

/** 空槽位 */
export function emptySlot(): ChartSlot {
  return { dimensions: [], measures: [], sortField: null, sortOrder: null, topN: null };
}

/** 解析图表槽位 JSON（非法 JSON 回落空槽位，错误由后端保存校验兜底） */
export function parseSlot(chart: Pick<Chart, 'slotJson' | 'topN'>): ChartSlot {
  const fallback = emptySlot();
  if (!chart.slotJson) {
    return { ...fallback, topN: chart.topN ?? null };
  }
  try {
    const parsed = JSON.parse(chart.slotJson) as Partial<ChartSlot>;
    return {
      dimensions: Array.isArray(parsed.dimensions) ? parsed.dimensions : [],
      measures: Array.isArray(parsed.measures)
        ? parsed.measures.filter((item): item is ChartMeasure => Boolean(item?.field && item?.agg))
        : [],
      sortField: parsed.sortField ?? null,
      sortOrder:
        parsed.sortOrder === 'ASC' || parsed.sortOrder === 'DESC' ? parsed.sortOrder : null,
      topN: chart.topN ?? parsed.topN ?? null,
    };
  } catch {
    return { ...fallback, topN: chart.topN ?? null };
  }
}

/** 解析样式 JSON（未知 key 由前端白名单收敛） */
export function parseStyle(chart: Pick<Chart, 'styleJson'>): ChartStyle {
  if (!chart.styleJson) {
    return {};
  }
  try {
    const parsed = JSON.parse(chart.styleJson) as ChartStyle;
    const style: ChartStyle = {};
    if (Array.isArray(parsed.palette)) {
      style.palette = parsed.palette.filter((color) => typeof color === 'string').slice(0, 8);
    }
    if (typeof parsed.title === 'string') {
      style.title = parsed.title.slice(0, 64);
    }
    if (typeof parsed.showLegend === 'boolean') {
      style.showLegend = parsed.showLegend;
    }
    if (typeof parsed.smooth === 'boolean') {
      style.smooth = parsed.smooth;
    }
    if (typeof parsed.background === 'string') {
      style.background = parsed.background.slice(0, 32);
    }
    return style;
  } catch {
    return {};
  }
}

/** 槽位数量提示文案（t 由调用方注入：组件传 useI18n，非组件传 tt） */
export function slotHint(t: Translate, definition: ChartDefinition): string {
  const dimensions =
    definition.minDimensions === definition.maxDimensions
      ? String(definition.minDimensions)
      : `${definition.minDimensions}-${definition.maxDimensions}`;
  const measures =
    definition.minMeasures === definition.maxMeasures
      ? String(definition.minMeasures)
      : `${definition.minMeasures}-${definition.maxMeasures}`;
  return t('chart.slotHint', { dimensions, measures });
}

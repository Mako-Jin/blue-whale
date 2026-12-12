// ECharts option 构建：把「列元数据 + 行数据 + 样式」翻译成图表配置
//
// 纯函数、不依赖 DOM 与 ECharts 运行时（仅 type import），便于单测。
// 渲染组件按需动态加载 echarts，避免首屏体积被图表库拖大。

import type { EChartsCoreOption } from 'echarts/core';
import type { ChartColumn, ChartData, ChartStyle } from '../api/bi';
import { PALETTES, type ChartDefinition } from './registry';

type Cell = string | number | boolean | null;
type Row = Cell[];

/** 取数结果的行列视图 */
interface Frame {
  rows: Row[];
  dimensions: ChartColumn[];
  measures: ChartColumn[];
  index: Map<string, number>;
}

/** 构建 ECharts option；表格/指标卡/进度排行返回 null（由 React 组件渲染） */
export function buildChartOption(
  definition: ChartDefinition,
  data: ChartData | null,
  style: ChartStyle,
): EChartsCoreOption | null {
  const frame = frameOf(data);
  if (!frame) {
    return null;
  }
  const palette = style.palette && style.palette.length > 0 ? style.palette : PALETTES[0].colors;
  switch (definition.type) {
    case 'line':
    case 'bar':
    case 'stackedBar':
      return cartesianOption(frame, definition, style, palette);
    case 'pie':
    case 'donut':
      return pieOption(frame, definition, style, palette);
    case 'scatter':
      return scatterOption(frame, style, palette);
    case 'radar':
      return radarOption(frame, style, palette);
    case 'funnel':
      return funnelOption(frame, style, palette);
    case 'gauge':
      return gaugeOption(frame, palette);
    case 'heatmap':
      return heatmapOption(frame, style, palette);
    case 'map':
      return mapFallbackOption(frame, style, palette);
    default:
      return null;
  }
}

/**
 * 列 → 维度/度量分组。
 *
 * @param data 取数结果
 * @returns 行列视图；无数据返回 null
 */
function frameOf(data: ChartData | null): Frame | null {
  if (!data || !data.columns || data.columns.length === 0 || data.rows.length === 0) {
    return null;
  }
  return {
    rows: data.rows as Row[],
    dimensions: data.columns.filter((column) => !column.agg),
    measures: data.columns.filter((column) => Boolean(column.agg)),
    index: new Map(data.columns.map((column, index) => [column.key, index])),
  };
}

/**
 * 取单元格。
 *
 * @param row 行
 * @param column 列
 * @param index 列键 → 下标
 * @returns 单元格值
 */
function cellOf(row: Row, column: ChartColumn, index: Map<string, number>): Cell {
  const position = index.get(column.key);
  return position === undefined ? null : (row[position] ?? null);
}

/**
 * 单元格转文本。
 *
 * @param cell 单元格
 * @returns 文本
 */
function textOf(cell: Cell): string {
  return cell === null || cell === undefined ? '-' : String(cell);
}

/**
 * 单元格转数字（不可解析按 0）。
 *
 * @param cell 单元格
 * @returns 数字
 */
function numberOf(cell: Cell): number {
  const value = Number(cell);
  return Number.isFinite(value) ? value : 0;
}

/**
 * 标题配置。
 *
 * @param style 样式
 * @returns 标题配置或 undefined
 */
function titleOf(style: ChartStyle): Record<string, unknown> | undefined {
  if (!style.title) {
    return undefined;
  }
  return { text: style.title, left: 8, top: 8, textStyle: { fontSize: 14, fontWeight: 600 } };
}

/**
 * 图例配置。
 *
 * @param style 样式
 * @returns 图例配置
 */
function legendOf(style: ChartStyle): Record<string, unknown> {
  return { show: style.showLegend !== false, top: style.title ? 34 : 8, left: 'center' };
}

/**
 * 网格配置。
 *
 * @param style 样式
 * @returns 网格配置
 */
function gridOf(style: ChartStyle): Record<string, unknown> {
  return { left: 16, right: 24, top: style.title ? 72 : 44, bottom: 28, containLabel: true };
}

/**
 * 折线/柱状/堆叠柱状。
 *
 * @param frame 行列视图
 * @param definition 图表定义
 * @param style 样式
 * @param palette 色板
 * @returns option
 */
function cartesianOption(
  frame: Frame,
  definition: ChartDefinition,
  style: ChartStyle,
  palette: string[],
): EChartsCoreOption {
  const dimension = frame.dimensions[0];
  const categories = frame.rows.map((row, position) =>
    dimension ? textOf(cellOf(row, dimension, frame.index)) : String(position + 1),
  );
  const series = frame.measures.map((measure) => ({
    name: measure.label,
    type: definition.type === 'line' ? 'line' : 'bar',
    smooth: definition.type === 'line' ? style.smooth !== false : undefined,
    stack: definition.type === 'stackedBar' ? 'total' : undefined,
    barMaxWidth: 36,
    emphasis: { focus: 'series' },
    data: frame.rows.map((row) => numberOf(cellOf(row, measure, frame.index))),
  }));
  return {
    color: palette,
    backgroundColor: style.background,
    title: titleOf(style),
    legend: legendOf(style),
    tooltip: { trigger: 'axis' },
    grid: gridOf(style),
    xAxis: { type: 'category', data: categories },
    yAxis: { type: 'value' },
    series,
  };
}

/**
 * 饼图/环形图。
 *
 * @param frame 行列视图
 * @param definition 图表定义
 * @param style 样式
 * @param palette 色板
 * @returns option
 */
function pieOption(
  frame: Frame,
  definition: ChartDefinition,
  style: ChartStyle,
  palette: string[],
): EChartsCoreOption {
  const dimension = frame.dimensions[0];
  const measure = frame.measures[0];
  const data = frame.rows.map((row) => ({
    name: dimension ? textOf(cellOf(row, dimension, frame.index)) : '-',
    value: measure ? numberOf(cellOf(row, measure, frame.index)) : 0,
  }));
  return {
    color: palette,
    backgroundColor: style.background,
    title: titleOf(style),
    legend: { ...legendOf(style), orient: 'vertical', left: 'left', top: 'middle' },
    tooltip: { trigger: 'item' },
    series: [
      {
        type: 'pie',
        radius: definition.type === 'donut' ? ['45%', '70%'] : ['0%', '68%'],
        center: ['58%', '54%'],
        data,
        label: { formatter: '{b}: {d}%' },
        emphasis: { label: { show: true, fontWeight: 600 } },
      },
    ],
  };
}

/**
 * 散点图（前两个度量分别作 x/y）。
 *
 * @param frame 行列视图
 * @param style 样式
 * @param palette 色板
 * @returns option
 */
function scatterOption(frame: Frame, style: ChartStyle, palette: string[]): EChartsCoreOption {
  const xMeasure = frame.measures[0];
  const yMeasure = frame.measures[1] ?? frame.measures[0];
  const data = frame.rows.map((row) => [
    xMeasure ? numberOf(cellOf(row, xMeasure, frame.index)) : 0,
    yMeasure ? numberOf(cellOf(row, yMeasure, frame.index)) : 0,
  ]);
  return {
    color: palette,
    backgroundColor: style.background,
    title: titleOf(style),
    tooltip: { trigger: 'item' },
    grid: gridOf(style),
    xAxis: { type: 'value', name: xMeasure?.label ?? '' },
    yAxis: { type: 'value', name: yMeasure?.label ?? '' },
    series: [{ type: 'scatter', symbolSize: 10, data }],
  };
}

/**
 * 雷达图。
 *
 * @param frame 行列视图
 * @param style 样式
 * @param palette 色板
 * @returns option
 */
function radarOption(frame: Frame, style: ChartStyle, palette: string[]): EChartsCoreOption {
  const dimension = frame.dimensions[0];
  const valuesOf = (row: Row): number[] =>
    frame.measures.map((measure) => numberOf(cellOf(row, measure, frame.index)));
  const indicators = frame.rows.map((row) => ({
    name: dimension ? textOf(cellOf(row, dimension, frame.index)) : '-',
    max: Math.max(1, ...valuesOf(row)) * 1.2,
  }));
  const data = frame.measures.map((measure) => ({
    name: measure.label,
    value: frame.rows.map((row) => numberOf(cellOf(row, measure, frame.index))),
  }));
  return {
    color: palette,
    backgroundColor: style.background,
    title: titleOf(style),
    legend: legendOf(style),
    tooltip: { trigger: 'item' },
    radar: { indicator: indicators, radius: '62%' },
    series: [{ type: 'radar', data, areaStyle: { opacity: 0.15 } }],
  };
}

/**
 * 漏斗图（按值降序）。
 *
 * @param frame 行列视图
 * @param style 样式
 * @param palette 色板
 * @returns option
 */
function funnelOption(frame: Frame, style: ChartStyle, palette: string[]): EChartsCoreOption {
  const dimension = frame.dimensions[0];
  const measure = frame.measures[0];
  const data = frame.rows
    .map((row) => ({
      name: dimension ? textOf(cellOf(row, dimension, frame.index)) : '-',
      value: measure ? numberOf(cellOf(row, measure, frame.index)) : 0,
    }))
    .sort((left, right) => right.value - left.value);
  return {
    color: palette,
    backgroundColor: style.background,
    title: titleOf(style),
    legend: legendOf(style),
    tooltip: { trigger: 'item', formatter: '{b}: {c}' },
    series: [
      {
        type: 'funnel',
        data,
        sort: 'descending',
        top: style.title ? 64 : 40,
        bottom: 24,
        label: { formatter: '{b}: {c}' },
      },
    ],
  };
}

/**
 * 仪表盘（单值）。
 *
 * @param frame 行列视图
 * @param palette 色板
 * @returns option
 */
function gaugeOption(frame: Frame, palette: string[]): EChartsCoreOption {
  const measure = frame.measures[0];
  const value = measure ? numberOf(cellOf(frame.rows[0], measure, frame.index)) : 0;
  const max = Math.max(100, Math.ceil(value * 1.2));
  return {
    color: palette,
    tooltip: { trigger: 'item' },
    series: [
      {
        type: 'gauge',
        min: 0,
        max,
        radius: '82%',
        progress: { show: true, width: 12 },
        axisLine: { lineStyle: { width: 12 } },
        detail: { valueAnimation: true, fontSize: 22 },
        data: [{ value, name: measure?.label ?? '' }],
      },
    ],
  };
}

/**
 * 热力图（两个维度 + 一个度量）。
 *
 * @param frame 行列视图
 * @param style 样式
 * @param palette 色板
 * @returns option
 */
function heatmapOption(frame: Frame, style: ChartStyle, palette: string[]): EChartsCoreOption {
  const [xDimension, yDimension] = frame.dimensions;
  const measure = frame.measures[0];
  const xValues = uniqueText(frame.rows, xDimension, frame.index);
  const yValues = uniqueText(frame.rows, yDimension, frame.index);
  const data = frame.rows.map((row) => [
    xValues.indexOf(textOf(cellOf(row, xDimension, frame.index))),
    yValues.indexOf(textOf(cellOf(row, yDimension, frame.index))),
    measure ? numberOf(cellOf(row, measure, frame.index)) : 0,
  ]);
  const values = data.map((item) => item[2]);
  return {
    color: palette,
    backgroundColor: style.background,
    title: titleOf(style),
    tooltip: { position: 'top' },
    grid: { ...gridOf(style), bottom: 64 },
    xAxis: { type: 'category', data: xValues, splitArea: { show: true } },
    yAxis: { type: 'category', data: yValues, splitArea: { show: true } },
    visualMap: {
      min: Math.min(...values, 0),
      max: Math.max(...values, 1),
      calculable: true,
      orient: 'horizontal',
      left: 'center',
      bottom: 4,
    },
    series: [{ type: 'heatmap', data, label: { show: false } }],
  };
}

/**
 * 区域地图回落：M1 未内置底图数据，以横向排行呈现（避免空图或假地图）。
 *
 * @param frame 行列视图
 * @param style 样式
 * @param palette 色板
 * @returns option
 */
function mapFallbackOption(frame: Frame, style: ChartStyle, palette: string[]): EChartsCoreOption {
  const dimension = frame.dimensions[0];
  const measure = frame.measures[0];
  const entries = frame.rows
    .map((row) => ({
      name: dimension ? textOf(cellOf(row, dimension, frame.index)) : '-',
      value: measure ? numberOf(cellOf(row, measure, frame.index)) : 0,
    }))
    .sort((left, right) => right.value - left.value);
  return {
    color: palette,
    backgroundColor: style.background,
    title: titleOf(style),
    tooltip: { trigger: 'axis' },
    grid: gridOf(style),
    xAxis: { type: 'value' },
    yAxis: { type: 'category', data: entries.map((item) => item.name), inverse: true },
    series: [
      {
        type: 'bar',
        barMaxWidth: 22,
        data: entries.map((item) => item.value),
        label: { show: true, position: 'right' },
      },
    ],
  };
}

/**
 * 按维度取值并保序去重。
 *
 * @param rows 行
 * @param column 维度列
 * @param index 列索引
 * @returns 去重后的文本值
 */
function uniqueText(rows: Row[], column: ChartColumn, index: Map<string, number>): string[] {
  return Array.from(new Set(rows.map((row) => textOf(cellOf(row, column, index)))));
}

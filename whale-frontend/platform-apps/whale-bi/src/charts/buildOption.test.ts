// 图表 option 构建单测：覆盖 14 个组件的分支与空数据兜底
//
// 只测纯函数，不初始化 ECharts；运行时注册由 ChartCanvas 动态加载。

import { describe, expect, it } from 'vitest';
import type { EChartsCoreOption } from 'echarts/core';
import type { ChartData } from '../api/bi';
import { buildChartOption } from './buildOption';
import { definitionOf } from './registry';

const DATA: ChartData = {
  columns: [
    { key: 'dim_0', label: '月份', field: 'month', role: 'TIME' },
    { key: 'measure_0', label: '销售额（SUM）', field: 'amount', role: 'MEASURE', agg: 'SUM' },
  ],
  rows: [
    ['2026-01', 100],
    ['2026-02', 200],
  ],
  total: 2,
  costMs: 5,
};

const HEATMAP_DATA: ChartData = {
  columns: [
    { key: 'dim_0', label: '区域', field: 'region', role: 'DIMENSION' },
    { key: 'dim_1', label: '月份', field: 'month', role: 'TIME' },
    { key: 'measure_0', label: '销售额（SUM）', field: 'amount', role: 'MEASURE', agg: 'SUM' },
  ],
  rows: [
    ['华东', '2026-01', 100],
    ['华南', '2026-01', 120],
    ['华东', '2026-02', 200],
  ],
  total: 3,
  costMs: 5,
};

/** 取 series 数组 */
function seriesOf(option: EChartsCoreOption): Array<Record<string, unknown>> {
  return option.series as Array<Record<string, unknown>>;
}

describe('图表 option 构建', () => {
  it('折线图生成分类轴与度量系列', () => {
    const option = buildChartOption(definitionOf('line'), DATA, {});
    expect(option).not.toBeNull();
    const series = seriesOf(option as EChartsCoreOption);
    expect(series).toHaveLength(1);
    expect(series[0].type).toBe('line');
    expect((option as EChartsCoreOption).xAxis).toMatchObject({
      type: 'category',
      data: ['2026-01', '2026-02'],
    });
  });

  it('堆叠柱状图带 stack', () => {
    const option = buildChartOption(definitionOf('stackedBar'), DATA, {});
    expect(seriesOf(option as EChartsCoreOption)[0]).toMatchObject({ type: 'bar', stack: 'total' });
  });

  it('饼图与环形图生成占比数据', () => {
    const pie = buildChartOption(definitionOf('pie'), DATA, {});
    const donut = buildChartOption(definitionOf('donut'), DATA, {});
    expect(seriesOf(pie as EChartsCoreOption)[0].data).toHaveLength(2);
    expect(seriesOf(donut as EChartsCoreOption)[0]).toMatchObject({ type: 'pie' });
  });

  it('仪表盘按值推导上限', () => {
    const option = buildChartOption(definitionOf('gauge'), DATA, {});
    expect(seriesOf(option as EChartsCoreOption)[0]).toMatchObject({ type: 'gauge', max: 120 });
  });

  it('热力图使用双维度坐标', () => {
    const option = buildChartOption(definitionOf('heatmap'), HEATMAP_DATA, {});
    expect(option).not.toBeNull();
    expect((option as EChartsCoreOption).xAxis).toMatchObject({ data: ['华东', '华南'] });
    expect(seriesOf(option as EChartsCoreOption)[0]).toMatchObject({ type: 'heatmap' });
  });

  it('雷达图生成指标与系列', () => {
    const option = buildChartOption(definitionOf('radar'), DATA, {});
    expect(seriesOf(option as EChartsCoreOption)[0]).toMatchObject({ type: 'radar' });
    expect((option as EChartsCoreOption).radar).toBeDefined();
  });

  it('区域地图以横向排行兜底', () => {
    const option = buildChartOption(definitionOf('map'), DATA, {});
    expect(seriesOf(option as EChartsCoreOption)[0]).toMatchObject({ type: 'bar' });
  });

  it('表格/指标卡/进度排行不生成 ECharts option', () => {
    expect(buildChartOption(definitionOf('table'), DATA, {})).toBeNull();
    expect(buildChartOption(definitionOf('metric'), DATA, {})).toBeNull();
    expect(buildChartOption(definitionOf('progress'), DATA, {})).toBeNull();
  });

  it('空数据返回 null', () => {
    expect(buildChartOption(definitionOf('line'), null, {})).toBeNull();
    expect(buildChartOption(definitionOf('line'), { ...DATA, rows: [] }, {})).toBeNull();
  });
});

// 大屏布局模型单测：解析容错、序列化白名单、默认摆放与边界收敛

import { describe, expect, it } from 'vitest';
import type { Chart, DashboardComponent, DashboardLayout } from '../api/bi';
import {
  GRID_COLUMNS,
  clampComponent,
  componentPanelStyle,
  createChartComponent,
  emptyLayout,
  layoutToJson,
  parseDashboardLayout,
  themeOf,
} from './layout';

const CHART = {
  id: '1900000000000000001',
  code: 'sales_trend',
  name: '销售趋势',
  datasetId: '1900000000000000002',
  chartType: 'line',
  styleJson: null,
  status: 1,
} as unknown as Chart;

describe('大屏布局模型', () => {
  it('非法 JSON 回落空布局，未知主题回落 default', () => {
    expect(parseDashboardLayout('not-json').components).toEqual([]);
    expect(parseDashboardLayout('{"themeCode":"mystery"}').themeCode).toBe('default');
    expect(parseDashboardLayout(null).themeCode).toBe('default');
  });

  it('序列化只保留白名单字段', () => {
    const layout: DashboardLayout = {
      themeCode: 'dark',
      background: '#0b1a33',
      components: [
        {
          id: 'c1',
          type: 'chart',
          chartId: '1900000000000000001',
          x: 40,
          y: 40,
          w: 600,
          h: 320,
          zIndex: 1,
          locked: false,
          title: '销售',
          style: { background: '#102542', evil: 'x' } as never,
          props: { hacked: true } as never,
        },
      ],
    };

    const parsed = JSON.parse(layoutToJson(layout)) as DashboardLayout & {
      components: Array<Record<string, unknown>>;
    };
    expect(parsed.themeCode).toBe('dark');
    expect(parsed.background).toBe('#0b1a33');
    expect(parsed.components[0].props).toEqual({});
    expect((parsed.components[0].style as Record<string, unknown>).evil).toBeUndefined();
  });

  it('图表组件默认摆放在画布范围内', () => {
    const component = createChartComponent(CHART, emptyLayout(), 'CANVAS', 1920, 1080);
    expect(component.type).toBe('chart');
    expect(component.chartId).toBe(CHART.id);
    expect(component.x + component.w).toBeLessThanOrEqual(1920);
    expect(component.y + component.h).toBeLessThanOrEqual(1080);
  });

  it('画布坐标越界后收敛回边界', () => {
    const component: DashboardComponent = {
      id: 'c1',
      type: 'text',
      chartId: null,
      x: 1900,
      y: -20,
      w: 400,
      h: 100,
      zIndex: 1,
      locked: false,
      props: {},
    };
    const clamped = clampComponent(component, 'CANVAS', 1920, 1080);
    expect(clamped.x).toBe(1520);
    expect(clamped.y).toBe(0);
    expect(clamped.w).toBe(400);
  });

  it('栅格坐标按 12 列收敛', () => {
    const component: DashboardComponent = {
      id: 'c2',
      type: 'text',
      chartId: null,
      x: 10,
      y: -1,
      w: 8,
      h: 2,
      zIndex: 1,
      locked: false,
      props: {},
    };
    const clamped = clampComponent(component, 'GRID', 1920, 1080);
    expect(clamped.x + clamped.w).toBeLessThanOrEqual(GRID_COLUMNS);
    expect(clamped.y).toBe(0);
  });

  it('组件级样式覆盖主题背景', () => {
    const theme = themeOf('dark');
    const component = parseDashboardLayout(
      '{"components":[{"id":"c1","type":"text","x":0,"y":0,"w":200,"h":60,"style":{"background":"#ff0000"}}]}',
    ).components[0];
    expect(componentPanelStyle(component, theme).background).toBe('#ff0000');
    expect(componentPanelStyle({ ...component, style: {} }, theme).background).toBe(theme.panel);
  });
});

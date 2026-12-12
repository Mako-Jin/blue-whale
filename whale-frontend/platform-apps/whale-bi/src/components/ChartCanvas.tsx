// 图表渲染容器：数据图表走 ECharts（动态加载），表格/指标卡/进度排行走 React 组件
//
// ECharts 实例统一由 ResizeObserver 触发 resize；容器卸载时 dispose，避免
// qiankun 切换子应用后残留画布与定时器。

import { useEffect, useMemo, useRef } from 'react';
import { Alert, Empty, Progress, Table, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { EChartsCoreOption } from 'echarts/core';
import type { ChartData, ChartStyle } from '../api/bi';
import { buildChartOption } from '../charts/buildOption';
import type { ChartDefinition } from '../charts/registry';
import { useI18n } from '../i18n';

type Cell = string | number | boolean | null;
type CellRow = Record<string, Cell>;

/** 图表渲染属性 */
interface ChartCanvasProps {
  data: ChartData | null;
  definition: ChartDefinition;
  style: ChartStyle;
  height?: number;
}

/** ECharts 实例的结构化类型（避免在组件里依赖 echarts 运行时的具体实现类型） */
interface EChartsInstance {
  setOption: (option: EChartsCoreOption, notMerge?: boolean) => void;
  resize: () => void;
  dispose: () => void;
}

/** 按图表定义渲染数据 */
export default function ChartCanvas({ data, definition, style, height = 360 }: ChartCanvasProps) {
  const { t } = useI18n();
  const option = useMemo(
    () => buildChartOption(definition, data, style),
    [definition, data, style],
  );
  if (!data || data.columns.length === 0 || data.rows.length === 0) {
    return <Empty description={t('chart.previewEmpty')} />;
  }
  if (definition.render === 'table') {
    return <DataTable data={data} height={height} />;
  }
  if (definition.render === 'metric') {
    return <MetricPanel data={data} />;
  }
  if (definition.render === 'progress') {
    return <ProgressPanel data={data} />;
  }
  if (!option) {
    return <Empty description={t('chart.previewEmpty')} />;
  }
  return (
    <>
      {definition.type === 'map' ? (
        <Alert type="info" showIcon style={{ marginBottom: 8 }} message={t('chart.mapFallback')} />
      ) : null}
      <EChart option={option} height={height} />
    </>
  );
}

/** ECharts 画布：动态 import 运行时，惰性初始化并跟随容器缩放 */
function EChart({ option, height }: { option: EChartsCoreOption; height: number }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return undefined;
    }
    let disposed = false;
    let instance: EChartsInstance | null = null;
    let observer: ResizeObserver | null = null;
    void import('../charts/runtime').then(({ echarts }) => {
      if (disposed) {
        return;
      }
      instance = echarts.init(container) as unknown as EChartsInstance;
      instance.setOption(option, true);
      observer = new ResizeObserver(() => instance?.resize());
      observer.observe(container);
    });
    return () => {
      disposed = true;
      observer?.disconnect();
      instance?.dispose();
      instance = null;
    };
  }, [option, height]);

  return <div ref={containerRef} style={{ width: '100%', height }} />;
}

/** 表格渲染：直接消费后端列元数据，行按列键摊平 */
function DataTable({ data, height }: { data: ChartData; height: number }) {
  const columns: ColumnsType<CellRow> = data.columns.map((column) => ({
    title: column.label || column.key,
    dataIndex: column.key,
    key: column.key,
    ellipsis: true,
    render: (value: Cell) => (value === null || value === undefined ? '-' : String(value)),
  }));
  const rows: CellRow[] = data.rows.map((row, rowIndex) => {
    const record: CellRow = { __rowKey: String(rowIndex + 1) };
    data.columns.forEach((column, columnIndex) => {
      record[column.key] = row[columnIndex] ?? null;
    });
    return record;
  });
  return (
    <Table<CellRow>
      rowKey="__rowKey"
      size="small"
      columns={columns}
      dataSource={rows}
      scroll={{ x: 'max-content', y: Math.max(160, height - 48) }}
      pagination={{ pageSize: 10, size: 'small', showSizeChanger: false }}
    />
  );
}

/** 指标卡：每个度量一张卡（单值） */
function MetricPanel({ data }: { data: ChartData }) {
  const measures = data.columns.filter((column) => column.agg);
  return (
    <div className="bi-metric-grid">
      {measures.map((column, index) => (
        <div className="bi-metric-card" key={column.key}>
          <Typography.Text type="secondary">{column.label}</Typography.Text>
          <Typography.Title level={2} className="bi-metric-value">
            {formatCell(data.rows[0]?.[index])}
          </Typography.Title>
        </div>
      ))}
    </div>
  );
}

/** 进度排行：维度 + 度量，按最大值折算百分比 */
function ProgressPanel({ data }: { data: ChartData }) {
  const { t } = useI18n();
  const dimension = data.columns.find((column) => !column.agg);
  const measure = data.columns.find((column) => column.agg);
  if (!dimension || !measure) {
    return <Empty description={t('chart.previewEmpty')} />;
  }
  const dimensionIndex = data.columns.indexOf(dimension);
  const measureIndex = data.columns.indexOf(measure);
  const entries = data.rows
    .map((row) => ({
      name: formatCell(row[dimensionIndex]),
      value: toNumber(row[measureIndex]),
    }))
    .sort((left, right) => right.value - left.value);
  const max = Math.max(1, ...entries.map((item) => Math.abs(item.value)));
  return (
    <div className="bi-progress-list">
      {entries.map((item) => (
        <div className="bi-progress-row" key={item.name}>
          <span className="bi-progress-name" title={item.name}>
            {item.name}
          </span>
          <Progress
            percent={Math.round((Math.abs(item.value) / max) * 100)}
            showInfo={false}
            strokeColor="#1677ff"
          />
          <span className="bi-progress-value">{item.value}</span>
        </div>
      ))}
    </div>
  );
}

/** 单元格转展示文本 */
function formatCell(cell: Cell | undefined): string {
  if (cell === null || cell === undefined) {
    return '-';
  }
  if (typeof cell === 'number') {
    return Number.isInteger(cell) ? cell.toLocaleString() : cell.toFixed(2);
  }
  return String(cell);
}

/** 单元格转数字 */
function toNumber(cell: Cell | undefined): number {
  const value = Number(cell);
  return Number.isFinite(value) ? value : 0;
}

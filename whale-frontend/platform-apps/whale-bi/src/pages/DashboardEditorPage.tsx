// 大屏编辑器（M2）：三栏（组件库 / 画布 / 数据与样式）
//
// 画布双模式：CANVAS 按设计稿等比缩放（绝对坐标 + 8px 吸附），GRID 按 12 列栅格。
// 拖拽/缩放只改本地状态，点击「保存布局」才提交；服务端用行版本号做乐观锁，
// 两个设计者同时保存时后写失败并提示刷新。

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Alert,
  App as AntdApp,
  Button,
  Divider,
  Empty,
  Input,
  InputNumber,
  Select,
  Space,
  Spin,
  Switch,
  Tag,
  Typography,
} from 'antd';
import {
  getDashboard,
  pageCharts,
  previewChartData,
  publishDashboard,
  saveDashboardLayout,
  type Chart,
  type ChartData,
  type Dashboard,
  type DashboardComponent,
  type DashboardComponentData,
  type DashboardLayout,
  type DashboardLayoutMode,
} from '../api/bi';
import { errorText } from '../api/client';
import DashboardComponentContent from '../components/DashboardComponentContent';
import {
  CANVAS_MIN_SIZE,
  CANVAS_SNAP,
  GRID_COLUMNS,
  GRID_GAP,
  GRID_ROW_HEIGHT,
  DASHBOARD_THEMES,
  clampComponent,
  componentPanelStyle,
  createChartComponent,
  createTextComponent,
  emptyLayout,
  gridCanvasHeight,
  layoutToJson,
  parseDashboardLayout,
  themeOf,
  type DashboardTheme,
} from '../dashboard/layout';
import { useI18n } from '../i18n';

/** 编辑器属性 */
interface DashboardEditorPageProps {
  id: string;
  onBack: () => void;
}

/** 画布尺寸监听 */
function useStageWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return undefined;
    }
    setWidth(element.clientWidth);
    const observer = new ResizeObserver((entries) => {
      setWidth(entries[0]?.contentRect.width ?? 0);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

/** 大屏编辑器 */
export default function DashboardEditorPage({ id, onBack }: DashboardEditorPageProps) {
  const { t } = useI18n();
  const { message } = AntdApp.useApp();
  const stage = useStageWidth();

  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [layout, setLayout] = useState<DashboardLayout>(emptyLayout());
  const [mode, setMode] = useState<DashboardLayoutMode>('CANVAS');
  const [designWidth, setDesignWidth] = useState(1920);
  const [designHeight, setDesignHeight] = useState(1080);
  const [version, setVersion] = useState<number | string>(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [charts, setCharts] = useState<Chart[]>([]);
  const [dataByChart, setDataByChart] = useState<Record<string, ChartData>>({});
  const [errorByChart, setErrorByChart] = useState<Record<string, string>>({});
  const [dataLoading, setDataLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const theme = themeOf(layout.themeCode);
  const ordered = useMemo(
    () => [...layout.components].sort((left, right) => left.zIndex - right.zIndex),
    [layout.components],
  );
  const selected = layout.components.find((item) => item.id === selectedId) ?? null;

  /** 按图表 ID 批量取数（失败只标记该图表） */
  const refreshData = useCallback(async (target: DashboardLayout) => {
    const chartIds = Array.from(
      new Set(
        target.components
          .filter((item) => item.type === 'chart' && item.chartId)
          .map((item) => item.chartId as string),
      ),
    );
    if (chartIds.length === 0) {
      setDataByChart({});
      setErrorByChart({});
      return;
    }
    setDataLoading(true);
    const data: Record<string, ChartData> = {};
    const errors: Record<string, string> = {};
    await Promise.all(
      chartIds.map(async (chartId) => {
        try {
          data[chartId] = await previewChartData(chartId);
        } catch (err) {
          errors[chartId] = errorText(err);
        }
      }),
    );
    setDataByChart(data);
    setErrorByChart(errors);
    setDataLoading(false);
  }, []);

  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const [detail, chartPage] = await Promise.all([
        getDashboard(id),
        pageCharts({ current: 1, size: 200 }),
      ]);
      const parsed = parseDashboardLayout(detail.layoutJson);
      setDashboard(detail);
      setLayout(parsed);
      setMode(detail.layoutMode);
      setDesignWidth(detail.designWidth);
      setDesignHeight(detail.designHeight);
      setVersion(detail.version);
      setCharts(chartPage.records ?? []);
      setError(null);
      setDirty(false);
      await refreshData(parsed);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [id, refreshData]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const chartOf = (chartId?: string | null): Chart | undefined =>
    charts.find((item) => item.id === chartId);

  /** 图表组件取数结果（编辑期容错） */
  const componentData = (component: DashboardComponent) => {
    if (component.type !== 'chart' || !component.chartId) {
      return null;
    }
    const chart = chartOf(component.chartId);
    return {
      componentId: component.id,
      chartId: component.chartId,
      chartName: chart?.name,
      chartType: chart?.chartType,
      styleJson: chart?.styleJson,
      data: dataByChart[component.chartId] ?? null,
      error: errorByChart[component.chartId] ?? null,
    };
  };

  const updateComponent = (target: DashboardComponent) => {
    setLayout((prev) => ({
      ...prev,
      components: prev.components.map((item) => (item.id === target.id ? target : item)),
    }));
    setDirty(true);
  };

  const patchComponent = (target: DashboardComponent, patch: Partial<DashboardComponent>) => {
    const next = { ...target, ...patch };
    updateComponent(clampComponent(next, mode, designWidth, designHeight));
  };

  const removeComponent = (target: DashboardComponent) => {
    setLayout((prev) => ({
      ...prev,
      components: prev.components.filter((item) => item.id !== target.id),
    }));
    setSelectedId(null);
    setDirty(true);
  };

  const addChart = (chartId: string) => {
    const chart = chartOf(chartId);
    if (!chart) {
      return;
    }
    const component = clampComponent(
      createChartComponent(chart, layout, mode, designWidth, designHeight),
      mode,
      designWidth,
      designHeight,
    );
    setLayout((prev) => ({ ...prev, components: [...prev.components, component] }));
    setSelectedId(component.id);
    setDirty(true);
    void refreshData({ ...layout, components: [...layout.components, component] });
  };

  const addText = () => {
    const component = clampComponent(
      createTextComponent(layout, mode, designWidth, designHeight),
      mode,
      designWidth,
      designHeight,
    );
    setLayout((prev) => ({ ...prev, components: [...prev.components, component] }));
    setSelectedId(component.id);
    setDirty(true);
  };

  const save = async (): Promise<boolean> => {
    setSaving(true);
    try {
      const saved = await saveDashboardLayout(id, {
        layoutMode: mode,
        designWidth,
        designHeight,
        layoutJson: layoutToJson(layout),
        version,
      });
      setDashboard(saved);
      setVersion(saved.version);
      setDirty(false);
      setError(null);
      message.success(t('editor.saved'));
      return true;
    } catch (err) {
      message.error(errorText(err));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    if (!(await save())) {
      return;
    }
    try {
      const result = await publishDashboard(id, t('editor.publishRemarkDefault'));
      message.success(
        `${t('dashboard.published')} ${t('dashboard.versionLabel', { version: result.versionNo })}`,
      );
      setDashboard((prev) =>
        prev ? { ...prev, status: 1, publishedVersionNo: result.versionNo } : prev,
      );
    } catch (err) {
      message.error(errorText(err));
    }
  };

  /** 拖拽 / 缩放统一入口 */
  const startTransform = (
    event: ReactPointerEvent<HTMLDivElement>,
    component: DashboardComponent,
    kind: 'move' | 'resize',
  ) => {
    event.stopPropagation();
    setSelectedId(component.id);
    if (component.locked) {
      return;
    }
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = { x: component.x, y: component.y, w: component.w, h: component.h };
    const scale = mode === 'CANVAS' ? (stage.width || designWidth) / designWidth : 1;
    const colWidth = (stage.width || 1200) / GRID_COLUMNS;
    const toUnitX = (px: number) => (mode === 'CANVAS' ? px / scale : px / colWidth);
    const toUnitY = (px: number) => (mode === 'CANVAS' ? px / scale : px / GRID_ROW_HEIGHT);
    const onMove = (moveEvent: PointerEvent) => {
      const dx = toUnitX(moveEvent.clientX - startX);
      const dy = toUnitY(moveEvent.clientY - startY);
      const next =
        kind === 'move'
          ? { ...component, x: origin.x + dx, y: origin.y + dy }
          : { ...component, w: origin.w + dx, h: origin.h + dy };
      if (mode === 'CANVAS' && kind === 'move') {
        next.x = Math.round(next.x / CANVAS_SNAP) * CANVAS_SNAP;
        next.y = Math.round(next.y / CANVAS_SNAP) * CANVAS_SNAP;
      }
      updateComponent(clampComponent(next, mode, designWidth, designHeight));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  if (loading) {
    return <Spin spinning style={{ display: 'block', padding: 48 }} />;
  }

  if (error) {
    return (
      <Alert
        type="error"
        showIcon
        message={t('editor.loadFailed')}
        description={error}
        action={<Button onClick={onBack}>{t('editor.back')}</Button>}
      />
    );
  }

  const scale = mode === 'CANVAS' ? (stage.width || designWidth) / Math.max(1, designWidth) : 1;
  const canvasHeight =
    mode === 'CANVAS'
      ? Math.max(240, designHeight * scale)
      : Math.max(320, gridCanvasHeight(layout));

  return (
    <div className="bi-editor">
      <div className="bi-editor-toolbar">
        <Space size={12} wrap>
          <Button onClick={onBack}>{t('editor.back')}</Button>
          <Typography.Text strong>{dashboard?.name ?? ''}</Typography.Text>
          <Tag color={mode === 'CANVAS' ? 'blue' : 'purple'}>
            {mode === 'CANVAS' ? t('dashboard.layoutCanvas') : t('dashboard.layoutGrid')}
          </Tag>
          <Typography.Text type="secondary">
            {t('editor.canvasSize', { width: designWidth, height: designHeight })}
          </Typography.Text>
          {dirty ? <Tag color="orange">{t('dashboard.statusDraft')}</Tag> : null}
        </Space>
        <Space>
          <Button loading={dataLoading} onClick={() => void refreshData(layout)}>
            {t('editor.refreshData')}
          </Button>
          <Button loading={saving} onClick={() => void save()}>
            {t('editor.save')}
          </Button>
          <Button type="primary" onClick={() => void publish()}>
            {t('dashboard.publish')}
          </Button>
        </Space>
      </div>

      <div className="bi-editor-body">
        <aside className="bi-editor-left">
          <Typography.Text strong>{t('editor.components')}</Typography.Text>
          <Divider style={{ margin: '8px 0' }} />
          <Typography.Text type="secondary">{t('editor.theme')}</Typography.Text>
          <Select
            style={{ width: '100%', marginTop: 4 }}
            value={theme.code}
            options={DASHBOARD_THEMES.map((item) => ({
              value: item.code,
              label: t(item.labelKey),
            }))}
            onChange={(code: string) => {
              setLayout((prev) => ({ ...prev, themeCode: code }));
              setDirty(true);
            }}
          />
          <Divider style={{ margin: '12px 0' }} />
          <Select
            showSearch
            optionFilterProp="label"
            style={{ width: '100%' }}
            placeholder={t('editor.addChart')}
            value={undefined}
            options={charts.map((chart) => ({
              value: chart.id,
              label: t('chart.option', { name: chart.name, code: chart.code }),
            }))}
            onChange={(chartId: string) => addChart(chartId)}
          />
          {charts.length === 0 ? (
            <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>
              {t('editor.emptyCharts')}
            </Typography.Paragraph>
          ) : null}
          <Button block style={{ marginTop: 8 }} onClick={addText}>
            {t('editor.addText')}
          </Button>
          <Divider style={{ margin: '12px 0' }} />
          <div className="bi-editor-component-list">
            {ordered.map((component) => (
              <div
                key={component.id}
                className={`bi-editor-component-item ${component.id === selectedId ? 'selected' : ''}`}
                onClick={() => setSelectedId(component.id)}
              >
                <span>
                  {component.title ||
                    (component.type === 'text' ? t('editor.addText') : component.chartId)}
                </span>
                {component.locked ? <Tag>{t('editor.locked')}</Tag> : null}
              </div>
            ))}
          </div>
          <Typography.Paragraph type="secondary" style={{ marginTop: 8, fontSize: 12 }}>
            {mode === 'GRID' ? t('editor.gridHint') : ''}
          </Typography.Paragraph>
        </aside>

        <div className="bi-editor-center" ref={stage.ref}>
          <div
            className="bi-db-stage bi-editor-stage"
            style={{
              background: layout.background ?? theme.background,
              height: canvasHeight,
            }}
            onPointerDown={() => setSelectedId(null)}
          >
            {mode === 'CANVAS' ? (
              <div
                className="bi-db-canvas"
                style={{ width: designWidth, height: designHeight, transform: `scale(${scale})` }}
              >
                {ordered.map((component) => (
                  <EditorNode
                    key={component.id}
                    component={component}
                    theme={theme}
                    selected={component.id === selectedId}
                    data={componentData(component)}
                    contentHeight={component.h - (component.style?.padding ?? 12) * 2}
                    onPointerDown={(event) => startTransform(event, component, 'move')}
                    onResize={(event) => startTransform(event, component, 'resize')}
                  />
                ))}
              </div>
            ) : (
              <div className="bi-db-grid">
                {ordered.map((component) => {
                  const colWidth = (stage.width || 1200) / GRID_COLUMNS;
                  const frame = {
                    left: component.x * colWidth + GRID_GAP / 2,
                    top: component.y * GRID_ROW_HEIGHT + GRID_GAP / 2,
                    width: Math.max(40, component.w * colWidth - GRID_GAP),
                    height: Math.max(40, component.h * GRID_ROW_HEIGHT - GRID_GAP),
                  };
                  return (
                    <EditorNode
                      key={component.id}
                      component={component}
                      theme={theme}
                      selected={component.id === selectedId}
                      data={componentData(component)}
                      frame={frame}
                      contentHeight={frame.height - (component.style?.padding ?? 12) * 2}
                      onPointerDown={(event) => startTransform(event, component, 'move')}
                      onResize={(event) => startTransform(event, component, 'resize')}
                    />
                  );
                })}
              </div>
            )}
            {layout.components.length === 0 ? (
              <div className="bi-editor-empty">
                <Empty description={t('editor.empty')} />
              </div>
            ) : null}
          </div>
        </div>

        <aside className="bi-editor-right">
          {selected ? (
            <Space direction="vertical" size={10} style={{ width: '100%' }}>
              <Typography.Text strong>{t('editor.style')}</Typography.Text>
              <Input
                addonBefore={t('editor.title')}
                value={selected.title ?? ''}
                maxLength={128}
                onChange={(event) => patchComponent(selected, { title: event.target.value })}
              />
              <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                <span>{t('editor.locked')}</span>
                <Switch
                  checked={selected.locked}
                  onChange={(locked) => patchComponent(selected, { locked })}
                />
              </Space>
              <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                <span>{t('editor.layer')}</span>
                <InputNumber
                  min={0}
                  max={9999}
                  value={selected.zIndex}
                  onChange={(value) =>
                    patchComponent(selected, { zIndex: value === null ? 0 : Number(value) })
                  }
                />
              </Space>
              <Divider style={{ margin: '4px 0' }} />
              <Typography.Text type="secondary">{t('editor.interaction')}</Typography.Text>
              <Space wrap>
                <InputNumber
                  addonBefore="X"
                  min={0}
                  value={selected.x}
                  onChange={(value) =>
                    patchComponent(selected, { x: value === null ? 0 : Number(value) })
                  }
                />
                <InputNumber
                  addonBefore="Y"
                  min={0}
                  value={selected.y}
                  onChange={(value) =>
                    patchComponent(selected, { y: value === null ? 0 : Number(value) })
                  }
                />
              </Space>
              <Space wrap>
                <InputNumber
                  addonBefore="W"
                  min={mode === 'CANVAS' ? CANVAS_MIN_SIZE : 1}
                  value={selected.w}
                  onChange={(value) =>
                    patchComponent(selected, { w: value === null ? selected.w : Number(value) })
                  }
                />
                <InputNumber
                  addonBefore="H"
                  min={mode === 'CANVAS' ? CANVAS_MIN_SIZE : 1}
                  value={selected.h}
                  onChange={(value) =>
                    patchComponent(selected, { h: value === null ? selected.h : Number(value) })
                  }
                />
              </Space>
              <Divider style={{ margin: '4px 0' }} />
              <Input
                addonBefore={t('editor.background')}
                placeholder="#102542"
                value={selected.style?.background ?? ''}
                onChange={(event) =>
                  patchComponent(selected, {
                    style: { ...selected.style, background: event.target.value },
                  })
                }
              />
              <Input
                addonBefore={t('editor.borderColor')}
                placeholder="#1f4a7a"
                value={selected.style?.borderColor ?? ''}
                onChange={(event) =>
                  patchComponent(selected, {
                    style: { ...selected.style, borderColor: event.target.value },
                  })
                }
              />
              <Input
                addonBefore={t('editor.titleColor')}
                placeholder="#7fd4ff"
                value={selected.style?.titleColor ?? ''}
                onChange={(event) =>
                  patchComponent(selected, {
                    style: { ...selected.style, titleColor: event.target.value },
                  })
                }
              />
              <Space wrap>
                <InputNumber
                  addonBefore={t('editor.borderRadius')}
                  min={0}
                  max={64}
                  value={selected.style?.borderRadius ?? 8}
                  onChange={(value) =>
                    patchComponent(selected, {
                      style: {
                        ...selected.style,
                        borderRadius: value === null ? 0 : Number(value),
                      },
                    })
                  }
                />
                <InputNumber
                  addonBefore={t('editor.padding')}
                  min={0}
                  max={64}
                  value={selected.style?.padding ?? 12}
                  onChange={(value) =>
                    patchComponent(selected, {
                      style: { ...selected.style, padding: value === null ? 0 : Number(value) },
                    })
                  }
                />
              </Space>
              <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                <span>{t('editor.showTitle')}</span>
                <Switch
                  checked={selected.style?.showTitle !== false}
                  onChange={(showTitle) =>
                    patchComponent(selected, {
                      style: { ...selected.style, showTitle },
                    })
                  }
                />
              </Space>

              {selected.type === 'text' ? (
                <>
                  <Divider style={{ margin: '4px 0' }} />
                  <Input.TextArea
                    rows={4}
                    maxLength={2000}
                    placeholder={t('editor.textContent')}
                    value={selected.props?.text ?? ''}
                    onChange={(event) =>
                      patchComponent(selected, {
                        props: { ...selected.props, text: event.target.value },
                      })
                    }
                  />
                  <Space wrap>
                    <Select
                      style={{ width: 110 }}
                      value={selected.props?.align ?? 'left'}
                      options={[
                        { value: 'left', label: 'left' },
                        { value: 'center', label: 'center' },
                        { value: 'right', label: 'right' },
                      ]}
                      onChange={(align: 'left' | 'center' | 'right') =>
                        patchComponent(selected, {
                          props: { ...selected.props, align },
                        })
                      }
                    />
                    <InputNumber
                      addonBefore={t('editor.fontSize')}
                      min={8}
                      max={72}
                      value={selected.props?.fontSize ?? 16}
                      onChange={(value) =>
                        patchComponent(selected, {
                          props: {
                            ...selected.props,
                            fontSize: value === null ? 16 : Number(value),
                          },
                        })
                      }
                    />
                  </Space>
                  <Input
                    addonBefore={t('editor.textColor')}
                    placeholder="#e6f0ff"
                    value={selected.props?.color ?? ''}
                    onChange={(event) =>
                      patchComponent(selected, {
                        props: { ...selected.props, color: event.target.value },
                      })
                    }
                  />
                </>
              ) : (
                <>
                  <Divider style={{ margin: '4px 0' }} />
                  <Typography.Text type="secondary">{t('editor.chartData')}</Typography.Text>
                  <Typography.Paragraph style={{ marginBottom: 0 }}>
                    {chartOf(selected.chartId)?.name ?? selected.chartId}
                  </Typography.Paragraph>
                </>
              )}

              <Button danger block onClick={() => removeComponent(selected)}>
                {t('editor.deleteComponent')}
              </Button>
            </Space>
          ) : (
            <Typography.Paragraph type="secondary">
              {t('editor.selectComponent')}
            </Typography.Paragraph>
          )}
        </aside>
      </div>
    </div>
  );
}

/** 编辑器画布节点（拖拽 + 右下角缩放） */
function EditorNode({
  component,
  theme,
  selected,
  data,
  frame,
  contentHeight,
  onPointerDown,
  onResize,
}: {
  component: DashboardComponent;
  theme: DashboardTheme;
  selected: boolean;
  data: DashboardComponentData | null;
  frame?: { left: number; top: number; width: number; height: number };
  contentHeight: number;
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onResize: (event: ReactPointerEvent<HTMLDivElement>) => void;
}) {
  const position = frame ?? {
    left: component.x,
    top: component.y,
    width: component.w,
    height: component.h,
  };
  return (
    <div
      className={`bi-db-node bi-db-edit-node ${selected ? 'selected' : ''} ${component.locked ? 'locked' : ''}`}
      style={{
        ...position,
        zIndex: component.zIndex,
        ...componentPanelStyle(component, theme),
      }}
      onPointerDown={onPointerDown}
    >
      <DashboardComponentContent
        component={component}
        theme={theme}
        data={data}
        contentHeight={contentHeight}
      />
      {!component.locked ? (
        <div className="bi-db-resize" onPointerDown={onResize} title="resize" />
      ) : null}
    </div>
  );
}

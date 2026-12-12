// 大屏布局模型：主题 token、布局解析与组件默认值
//
// 后端是布局的最终裁决（白名单/坐标范围），这里只做前端编辑期的默认值、主题三级回退
// （组件样式 > 主题 token > 系统默认）与容错解析，避免脏 JSON 让编辑器白屏。

import { tt } from '../i18n/t';
import type { MessageKey } from '../i18n';
import type {
  Chart,
  DashboardComponent,
  DashboardComponentStyle,
  DashboardLayout,
  DashboardLayoutMode,
  DashboardTextProps,
} from '../api/bi';

/** 栅格模式单行高度（像素） */
export const GRID_ROW_HEIGHT = 44;

/** 栅格模式列间距 */
export const GRID_GAP = 12;

/** 栅格列数 */
export const GRID_COLUMNS = 12;

/** 画布模式吸附步长 */
export const CANVAS_SNAP = 8;

/** 画布组件最小尺寸 */
export const CANVAS_MIN_SIZE = 40;

/** 主题 token（三级覆盖的最底层） */
export interface DashboardTheme {
  code: string;
  labelKey: MessageKey;
  background: string;
  panel: string;
  panelBorder: string;
  title: string;
  text: string;
  palette: string[];
}

/** 内置主题（与后端 themeCode 白名单一致） */
export const DASHBOARD_THEMES: DashboardTheme[] = [
  {
    code: 'default',
    labelKey: 'editor.themeLight',
    background: '#f5f6f8',
    panel: '#ffffff',
    panelBorder: '#e6eef8',
    title: '#1f2937',
    text: '#4b5563',
    palette: [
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
    code: 'dark',
    labelKey: 'editor.themeDark',
    background: '#0b1a33',
    panel: '#102542',
    panelBorder: '#1f4a7a',
    title: '#e6f0ff',
    text: '#a8c4e6',
    palette: [
      '#5b8ff9',
      '#61ddaa',
      '#f6bd16',
      '#ff9845',
      '#ff6b81',
      '#9270ca',
      '#36cbcb',
      '#4ecb73',
    ],
  },
  {
    code: 'tech',
    labelKey: 'editor.themeTechBlue',
    background: '#04162e',
    panel: 'rgba(10, 40, 80, 0.86)',
    panelBorder: '#1a5f9e',
    title: '#7fd4ff',
    text: '#bfe4ff',
    palette: [
      '#00e5ff',
      '#36cfc9',
      '#5b8ff9',
      '#9254de',
      '#ffc53d',
      '#ff7a45',
      '#73d13d',
      '#4096ff',
    ],
  },
  {
    code: 'light',
    labelKey: 'editor.themeBright',
    background: '#ffffff',
    panel: '#f8fafc',
    panelBorder: '#e2e8f0',
    title: '#0f172a',
    text: '#475569',
    palette: [
      '#2563eb',
      '#0d9488',
      '#16a34a',
      '#d97706',
      '#dc2626',
      '#7c3aed',
      '#db2777',
      '#0284c7',
    ],
  },
];

/** 按编码取主题（未知回落浅色） */
export function themeOf(code?: string | null): DashboardTheme {
  return DASHBOARD_THEMES.find((item) => item.code === code) ?? DASHBOARD_THEMES[0];
}

/** 空布局 */
export function emptyLayout(): DashboardLayout {
  return { themeCode: 'default', background: null, components: [] };
}

/** 布局 JSON 解析（非法 JSON 回落空布局） */
export function parseDashboardLayout(json?: string | null): DashboardLayout {
  if (!json) {
    return emptyLayout();
  }
  try {
    const parsed = JSON.parse(json) as Partial<DashboardLayout>;
    const components = Array.isArray(parsed.components)
      ? parsed.components
          .map(normalizeComponent)
          .filter((item): item is DashboardComponent => !!item)
      : [];
    return {
      themeCode: themeOf(parsed.themeCode).code,
      background: typeof parsed.background === 'string' ? parsed.background : null,
      components,
    };
  } catch {
    return emptyLayout();
  }
}

/** 布局序列化（只提交白名单字段） */
export function layoutToJson(layout: DashboardLayout): string {
  return JSON.stringify({
    themeCode: layout.themeCode ?? 'default',
    background: layout.background ?? null,
    components: layout.components.map((component) => ({
      id: component.id,
      type: component.type,
      chartId: component.type === 'chart' ? (component.chartId ?? null) : null,
      x: component.x,
      y: component.y,
      w: component.w,
      h: component.h,
      zIndex: component.zIndex,
      locked: component.locked,
      title: component.title ?? null,
      style: serializeStyle(component.style),
      props: component.type === 'text' ? serializeTextProps(component.props) : {},
    })),
  });
}

/** 组件样式白名单序列化（与后端 key 保持一致） */
function serializeStyle(style?: DashboardComponentStyle): DashboardComponentStyle {
  if (!style) {
    return {};
  }
  const result: DashboardComponentStyle = {};
  if (typeof style.background === 'string') result.background = style.background;
  if (typeof style.titleColor === 'string') result.titleColor = style.titleColor;
  if (typeof style.borderColor === 'string') result.borderColor = style.borderColor;
  if (typeof style.borderRadius === 'number') result.borderRadius = style.borderRadius;
  if (typeof style.padding === 'number') result.padding = style.padding;
  if (typeof style.fontSize === 'number') result.fontSize = style.fontSize;
  if (typeof style.opacity === 'number') result.opacity = style.opacity;
  if (typeof style.showTitle === 'boolean') result.showTitle = style.showTitle;
  return result;
}

/** 文本属性白名单序列化 */
function serializeTextProps(props?: DashboardTextProps): DashboardTextProps {
  if (!props) {
    return {};
  }
  const result: DashboardTextProps = {};
  if (typeof props.text === 'string') result.text = props.text;
  if (props.align === 'left' || props.align === 'center' || props.align === 'right') {
    result.align = props.align;
  }
  if (typeof props.fontSize === 'number') result.fontSize = props.fontSize;
  if (typeof props.color === 'string') result.color = props.color;
  return result;
}

/** 生成组件 ID（服务端仍会做唯一性与格式校验） */
export function newComponentId(): string {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * 新增图表组件（按已有组件数量自动错位摆放）。
 *
 * @param chart 图表
 * @param layout 当前布局
 * @param mode 布局模式
 * @param designWidth 设计稿宽
 * @param designHeight 设计稿高
 * @returns 新组件
 */
export function createChartComponent(
  chart: Chart,
  layout: DashboardLayout,
  mode: DashboardLayoutMode,
  designWidth: number,
  designHeight: number,
): DashboardComponent {
  const order = layout.components.length;
  const frame = defaultFrame(order, mode, designWidth, designHeight);
  return {
    id: newComponentId(),
    type: 'chart',
    chartId: chart.id,
    ...frame,
    zIndex: nextZIndex(layout),
    locked: false,
    title: chart.name,
    style: {},
    props: {},
  };
}

/**
 * 新增文本组件。
 *
 * @param layout 当前布局
 * @param mode 布局模式
 * @param designWidth 设计稿宽
 * @param designHeight 设计稿高
 * @returns 新组件
 */
export function createTextComponent(
  layout: DashboardLayout,
  mode: DashboardLayoutMode,
  designWidth: number,
  designHeight: number,
): DashboardComponent {
  const order = layout.components.length;
  const frame =
    mode === 'GRID'
      ? { x: 0, y: order * 2, w: 12, h: 2 }
      : {
          x: 40,
          y: Math.min(40 + order * 80, Math.max(40, designHeight - 100)),
          w: Math.min(600, Math.max(200, designWidth - 80)),
          h: 64,
        };
  return {
    id: newComponentId(),
    type: 'text',
    chartId: null,
    ...frame,
    zIndex: nextZIndex(layout),
    locked: false,
    title: null,
    style: {},
    // 默认文本按「创建时界面语言」落库，之后就是用户内容，不再跟随语言
    props: { text: tt('editor.textDefault'), align: 'left', fontSize: 16 },
  };
}

/** 下一个层级 */
export function nextZIndex(layout: DashboardLayout): number {
  return layout.components.reduce((max, item) => Math.max(max, item.zIndex), 0) + 1;
}

/**
 * 把组件收敛到画布/栅格边界内（拖动与缩放后调用）。
 *
 * @param component 组件
 * @param mode 布局模式
 * @param designWidth 设计稿宽
 * @param designHeight 设计稿高
 * @returns 新组件
 */
export function clampComponent(
  component: DashboardComponent,
  mode: DashboardLayoutMode,
  designWidth: number,
  designHeight: number,
): DashboardComponent {
  if (mode === 'GRID') {
    const w = Math.min(Math.max(1, Math.round(component.w)), GRID_COLUMNS);
    const h = Math.max(1, Math.round(component.h));
    const x = Math.min(Math.max(0, Math.round(component.x)), GRID_COLUMNS - w);
    const y = Math.max(0, Math.round(component.y));
    return { ...component, x, y, w, h };
  }
  const w = Math.min(Math.max(CANVAS_MIN_SIZE, Math.round(component.w)), designWidth);
  const h = Math.min(Math.max(CANVAS_MIN_SIZE, Math.round(component.h)), designHeight);
  const x = Math.min(Math.max(0, Math.round(component.x)), designWidth - w);
  const y = Math.min(Math.max(0, Math.round(component.y)), designHeight - h);
  return { ...component, x, y, w, h };
}

/** 组件容器样式（主题 → 组件级覆盖） */
export function componentPanelStyle(
  component: DashboardComponent,
  theme: DashboardTheme,
): Record<string, string | number> {
  const style: DashboardComponentStyle = component.style ?? {};
  return {
    background: style.background ?? theme.panel,
    border: `1px solid ${style.borderColor ?? theme.panelBorder}`,
    borderRadius: style.borderRadius ?? 8,
    padding: style.padding ?? 12,
    opacity: style.opacity ?? 1,
  };
}

/** 组件标题颜色（组件级覆盖优先） */
export function componentTitleColor(component: DashboardComponent, theme: DashboardTheme): string {
  return component.style?.titleColor ?? theme.title;
}

/** 文本组件样式 */
export function textStyle(
  component: DashboardComponent,
  theme: DashboardTheme,
): Record<string, string | number> {
  const props: DashboardTextProps = component.props ?? {};
  return {
    color: props.color ?? theme.title,
    fontSize: props.fontSize ?? 16,
    textAlign: props.align ?? 'left',
    whiteSpace: 'pre-wrap',
    overflow: 'hidden',
  };
}

/** 栅格画布高度（按已用最高行数 + 边距） */
export function gridCanvasHeight(layout: DashboardLayout): number {
  const rows = layout.components.reduce((max, item) => Math.max(max, item.y + item.h), 0);
  return Math.max(6, rows) * GRID_ROW_HEIGHT + 64;
}

/**
 * 默认摆放位置（第 order 个组件）。
 *
 * @param order 序号
 * @param mode 布局模式
 * @param designWidth 设计稿宽
 * @param designHeight 设计稿高
 * @returns 坐标与尺寸
 */
function defaultFrame(
  order: number,
  mode: DashboardLayoutMode,
  designWidth: number,
  designHeight: number,
): { x: number; y: number; w: number; h: number } {
  if (mode === 'GRID') {
    return { x: (order % 2) * 6, y: Math.floor(order / 2) * 6, w: 6, h: 6 };
  }
  const columns = Math.max(1, Math.floor((designWidth - 80) / 600));
  const w = Math.min(560, designWidth - 80);
  const h = Math.min(320, designHeight - 80);
  const x = Math.min(40 + (order % columns) * (w + 24), designWidth - w);
  const y = Math.min(40 + Math.floor(order / columns) * (h + 24), designHeight - h);
  return { x: Math.max(0, x), y: Math.max(0, y), w, h };
}

/** 单个组件防御性归一化（后端已归一化，这里只挡脏 JSON） */
function normalizeComponent(input: DashboardComponent): DashboardComponent | null {
  if (!input || (input.type !== 'chart' && input.type !== 'text')) {
    return null;
  }
  const numeric = (value: unknown): number => (Number.isFinite(Number(value)) ? Number(value) : 0);
  const style: DashboardComponentStyle = {};
  if (input.style && typeof input.style === 'object') {
    const source = input.style as Record<string, unknown>;
    if (typeof source.background === 'string') style.background = source.background;
    if (typeof source.titleColor === 'string') style.titleColor = source.titleColor;
    if (typeof source.borderColor === 'string') style.borderColor = source.borderColor;
    if (typeof source.borderRadius === 'number') style.borderRadius = source.borderRadius;
    if (typeof source.padding === 'number') style.padding = source.padding;
    if (typeof source.fontSize === 'number') style.fontSize = source.fontSize;
    if (typeof source.opacity === 'number') style.opacity = source.opacity;
    if (typeof source.showTitle === 'boolean') style.showTitle = source.showTitle;
  }
  const props: DashboardTextProps = {};
  if (input.props && typeof input.props === 'object') {
    const source = input.props as Record<string, unknown>;
    if (typeof source.text === 'string') props.text = source.text;
    if (source.align === 'left' || source.align === 'center' || source.align === 'right')
      props.align = source.align;
    if (typeof source.fontSize === 'number') props.fontSize = source.fontSize;
    if (typeof source.color === 'string') props.color = source.color;
  }
  return {
    id: typeof input.id === 'string' ? input.id : '',
    type: input.type,
    chartId: input.type === 'chart' && input.chartId ? String(input.chartId) : null,
    x: numeric(input.x),
    y: numeric(input.y),
    w: numeric(input.w),
    h: numeric(input.h),
    zIndex: numeric(input.zIndex),
    locked: input.locked === true,
    title: typeof input.title === 'string' ? input.title : null,
    style,
    props,
  };
}

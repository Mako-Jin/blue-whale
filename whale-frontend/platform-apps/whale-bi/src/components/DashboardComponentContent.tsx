// 大屏组件内容渲染：图表走 ECharts 容器，文本只渲染纯文本
//
// 组件级样式 > 主题 token > 系统默认，三级回退在这里收敛；失败组件只显示错误态，
// 不填充 0 或假数据。

import { Alert, Empty } from 'antd';
import type { DashboardComponent, DashboardComponentData } from '../api/bi';
import ChartCanvas from './ChartCanvas';
import { definitionOf, parseStyle } from '../charts/registry';
import type { DashboardTheme } from '../dashboard/layout';
import { componentTitleColor, textStyle } from '../dashboard/layout';
import { useI18n } from '../i18n';

/** 组件内容属性 */
interface DashboardComponentContentProps {
  component: DashboardComponent;
  theme: DashboardTheme;
  /** 组件取数结果（编辑期可能尚未加载） */
  data?: DashboardComponentData | null;
  /** 组件内容区高度（已扣除内边距与标题） */
  contentHeight: number;
}

/** 渲染单个大屏组件 */
export default function DashboardComponentContent({
  component,
  theme,
  data,
  contentHeight,
}: DashboardComponentContentProps) {
  const { t } = useI18n();
  const showTitle = component.style?.showTitle !== false;
  const title = component.title || data?.chartName || '';
  const bodyHeight = Math.max(80, contentHeight - (showTitle && title ? 28 : 0));

  if (component.type === 'text') {
    return (
      <div className="bi-db-text" style={textStyle(component, theme)}>
        {component.props?.text ?? ''}
      </div>
    );
  }

  const styleJson = data?.styleJson ?? null;
  const chartStyle = parseStyle({ styleJson });
  const definition = definitionOf(data?.chartType);

  return (
    <div className="bi-db-component">
      {showTitle && title ? (
        <div
          className="bi-db-component-title"
          style={{ color: componentTitleColor(component, theme) }}
        >
          {title}
        </div>
      ) : null}
      {data?.error ? (
        <Alert
          type="error"
          showIcon
          message={t('viewer.componentFailed')}
          description={data.error}
        />
      ) : null}
      {!data?.error && data?.data ? (
        <ChartCanvas
          data={data.data}
          definition={definition}
          style={{ ...chartStyle, palette: chartStyle.palette ?? theme.palette }}
          height={bodyHeight}
        />
      ) : null}
      {!data?.error && !data?.data ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('viewer.noData')} />
      ) : null}
    </div>
  );
}

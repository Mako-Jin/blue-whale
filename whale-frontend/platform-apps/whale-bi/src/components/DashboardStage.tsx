// 大屏只读画布：CANVAS 等比缩放 / GRID 12 列自适应
//
// 发布快照与编辑器预览共用同一套组件内容渲染；画布本身只做坐标换算与主题背景。

import { useEffect, useRef, useState } from 'react';
import type { DashboardComponentData, DashboardLayout, DashboardLayoutMode } from '../api/bi';
import {
  GRID_COLUMNS,
  GRID_GAP,
  GRID_ROW_HEIGHT,
  componentPanelStyle,
  gridCanvasHeight,
  type DashboardTheme,
} from '../dashboard/layout';
import DashboardComponentContent from './DashboardComponentContent';

/** 只读画布属性 */
interface DashboardStageProps {
  layout: DashboardLayout;
  mode: DashboardLayoutMode;
  designWidth: number;
  designHeight: number;
  theme: DashboardTheme;
  /** 组件 ID → 取数结果 */
  dataMap: Record<string, DashboardComponentData>;
}

/** 只读大屏画布 */
export default function DashboardStage({
  layout,
  mode,
  designWidth,
  designHeight,
  theme,
  dataMap,
}: DashboardStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return undefined;
    }
    setWidth(container.clientWidth);
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width ?? 0;
      setWidth(next);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const ordered = [...layout.components].sort((left, right) => left.zIndex - right.zIndex);
  const scale = width > 0 ? width / Math.max(1, designWidth) : 1;

  return (
    <div
      ref={containerRef}
      className="bi-db-stage"
      style={{
        background: layout.background ?? theme.background,
        height:
          mode === 'CANVAS'
            ? Math.max(240, designHeight * scale)
            : Math.max(320, gridCanvasHeight(layout)),
      }}
    >
      {mode === 'CANVAS' ? (
        <div
          className="bi-db-canvas"
          style={{
            width: designWidth,
            height: designHeight,
            transform: `scale(${scale})`,
          }}
        >
          {ordered.map((component) => {
            const padding = component.style?.padding ?? 12;
            return (
              <div
                key={component.id}
                className="bi-db-node"
                style={{
                  left: component.x,
                  top: component.y,
                  width: component.w,
                  height: component.h,
                  zIndex: component.zIndex,
                  ...componentPanelStyle(component, theme),
                }}
              >
                <DashboardComponentContent
                  component={component}
                  theme={theme}
                  data={dataMap[component.id]}
                  contentHeight={component.h - padding * 2}
                />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bi-db-grid">
          {ordered.map((component) => {
            const colWidth = (width || 1200) / GRID_COLUMNS;
            const frame = {
              left: component.x * colWidth + GRID_GAP / 2,
              top: component.y * GRID_ROW_HEIGHT + GRID_GAP / 2,
              width: Math.max(40, component.w * colWidth - GRID_GAP),
              height: Math.max(40, component.h * GRID_ROW_HEIGHT - GRID_GAP),
            };
            const padding = component.style?.padding ?? 12;
            return (
              <div
                key={component.id}
                className="bi-db-node"
                style={{
                  ...frame,
                  zIndex: component.zIndex,
                  ...componentPanelStyle(component, theme),
                }}
              >
                <DashboardComponentContent
                  component={component}
                  theme={theme}
                  data={dataMap[component.id]}
                  contentHeight={frame.height - padding * 2}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

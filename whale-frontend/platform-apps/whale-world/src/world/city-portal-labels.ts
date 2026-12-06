/**
 * 传送门世界坐标标签（Phase 5.2 第三片）。
 *
 * <p>从 `city.ts` 抽出的 DOM 标签层：按传送门生成绝对定位的 `div`，每帧把
 * 世界坐标投影成屏幕坐标并写 transform / opacity。相机与画布尺寸由调用方
 * 用 `project` 闭包提供，模块本身不依赖相机、场景或玩家。</p>
 *
 * <p>透明度仍做去重缓存：不可见标签每帧重写 `opacity='0'` 会反复触发 style
 * 脏标记；transform 不缓存，相机每帧都在动。</p>
 */

import * as THREE from 'three';

/** 生成标签所需的最少字段 */
export interface PortalLabelSource {
  nodeKey: string;
  name: string;
  x: number;
  z: number;
}

export interface ProjectedLabel {
  visible: boolean;
  x: number;
  y: number;
  opacity: number;
}

export interface PortalLabelProjectOptions {
  maxDist: number;
  fadeStart: number;
  fadeSpan: number;
}

export interface PortalLabelOptions<T extends PortalLabelSource> {
  /** 标签层容器（`#bww-labels`） */
  layer: HTMLElement;
  portals: readonly T[];
  /** 初始文案（通常走 cityName） */
  labelFor: (portal: T) => string;
  /** 世界坐标 → 屏幕坐标；相机与画布尺寸由调用方闭包捕获 */
  project: (pos: THREE.Vector3, options: PortalLabelProjectOptions) => ProjectedLabel;
}

export interface PortalLabelItem {
  el: HTMLElement;
  nodeKey: string;
  zhName: string;
  name: string;
}

export interface PortalLabelHandle {
  items: PortalLabelItem[];
  /** 语言切换后就地重写文案（不重建 DOM） */
  relabel: (labelFor: (nodeKey: string, zhName: string) => string) => void;
  /** 每帧投影；不可见时写 opacity 0 */
  update: () => void;
  dispose: () => void;
}

export function createPortalLabels<T extends PortalLabelSource>(
  options: PortalLabelOptions<T>,
): PortalLabelHandle {
  const { layer, portals, labelFor, project } = options;
  const opacityCache = new WeakMap<HTMLElement, string>();

  const setOpacity = (el: HTMLElement, value: string): void => {
    if (opacityCache.get(el) === value) {
      return;
    }
    el.style.opacity = value;
    opacityCache.set(el, value);
  };

  const items: Array<PortalLabelItem & { pos: THREE.Vector3 }> = portals.map((portal) => {
    const el = document.createElement('div');
    el.className = 'bww-plabel';
    const name = labelFor(portal);
    el.textContent = name;
    layer.appendChild(el);
    return {
      el,
      pos: new THREE.Vector3(portal.x, 7.4, portal.z),
      nodeKey: portal.nodeKey,
      zhName: portal.name,
      name,
    };
  });

  const relabel = (next: (nodeKey: string, zhName: string) => string): void => {
    for (const item of items) {
      item.name = next(item.nodeKey, item.zhName);
      item.el.textContent = item.name;
    }
  };

  const update = (): void => {
    for (const item of items) {
      // 42 米内可见（26 米起淡出）：远处标签会在屏幕顶聚成一排遮住 HUD
      const p = project(item.pos, { maxDist: 42, fadeStart: 26, fadeSpan: 16 });
      if (!p.visible) {
        setOpacity(item.el, '0');
        continue;
      }
      item.el.style.transform = `translate(-50%,-50%) translate(${p.x}px,${p.y}px)`;
      setOpacity(item.el, String(p.opacity));
    }
  };

  return {
    items,
    relabel,
    update,
    dispose() {
      for (const item of items) {
        item.el.remove();
      }
    },
  };
}

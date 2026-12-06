/**
 * 传送门面板（Phase 5.2 第二片）。
 *
 * <p>从 `city.ts` 抽出的纯 UI 部分：按 `portals` 生成面板条目、开合面板、
 * 「进入」按钮的 2D 跳转兜底。它不碰相机、场景或玩家，只收面板节点与
 * 三个回调（传送 / 跳转 / 提示），所以可以独立测试与复用。</p>
 */

import * as THREE from 'three';
import { ct, cityName, citySub } from './city-terms';

/** 面板需要的最少字段；`city.ts` 的 PortalEntry 结构上满足它 */
export interface PortalEntryLike {
  nodeKey: string;
  name: string;
  sub: string;
  route: string;
  color: number;
}

export interface PortalUiOptions<T extends PortalEntryLike> {
  /** 面板容器 */
  panel: HTMLElement;
  /** 条目列表容器 */
  list: HTMLElement;
  portals: readonly T[];
  /** 点条目：镜头飞向该传送门 */
  teleport: (portal: T) => void;
  /** 「进入」按钮：跳 2D 子应用 */
  navigate: (route: string) => void;
  poweredByQiankun: boolean;
  /** 独立运行时的兜底提示 */
  notify: (title: string, sub: string) => void;
}

export interface PortalUiHandle {
  /** 语言切换等场景重建条目 */
  rebuild: () => void;
  toggle: () => void;
  close: () => void;
  isOpen: () => boolean;
}

export function createPortalUi<T extends PortalEntryLike>(
  options: PortalUiOptions<T>,
): PortalUiHandle {
  const { panel, list, portals, teleport, navigate, poweredByQiankun, notify } = options;

  const close = (): void => {
    panel.classList.remove('bww-open');
  };

  const rebuild = (): void => {
    list.innerHTML = '';
    portals.forEach((portal, index) => {
      const btn = document.createElement('button');
      btn.className = 'bww-portal-item';
      btn.innerHTML = `<span class="bww-pi-idx">${index + 1}</span>
      <span class="bww-pi-name">${cityName(portal.nodeKey, portal.name)}</span>
      <span class="bww-pi-sub">${citySub(portal.nodeKey, portal.sub)}</span>
      <button type="button" class="bww-pi-enter">${ct('进入 ›')}</button>`;
      btn.style.setProperty('--pc', `#${new THREE.Color(portal.color).getHexString()}`);
      btn.addEventListener('click', () => teleport(portal));
      const enterBtn = btn.querySelector('.bww-pi-enter');
      if (enterBtn) {
        enterBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          close();
          if (poweredByQiankun) {
            navigate(portal.route);
          } else {
            notify(ct('独立运行模式'), ct('2D 宫殿跳转需在平台基座内访问 /world'));
          }
        });
      }
      list.appendChild(btn);
    });
  };

  rebuild();

  return {
    rebuild,
    toggle: () => panel.classList.toggle('bww-open'),
    close,
    isOpen: () => panel.classList.contains('bww-open'),
  };
}

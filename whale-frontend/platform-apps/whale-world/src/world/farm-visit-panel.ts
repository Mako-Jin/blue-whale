/**
 * 农庄木牌面板 + 参观横幅（P4）。
 *
 * <p>院门内侧的农事册木牌不再只弹一条 toast：按 E 展开面板，既能看粮仓与
 * 农事册，也能选一位邻居去参观。进入参观模式后，面板收起、顶部横幅常驻，
 * 提供「回家」；走远 34 米自动合上面板（横幅不随距离消失）。</p>
 *
 * <p>面板只负责展示与点击回调，邻居列表拉取、参观状态与写操作都在 city.ts；
 * 文案全部走 ct / ctf，切换语言时就地重绘。</p>
 */

import { ct, ctf } from './city-terms';
import { subscribeUiLanguage } from './uiLang';

export interface FarmVisitPanelOptions {
  /** 木牌交互点；离开 34 米自动合上面板 */
  x: number;
  z: number;
  /** 每次打开时回调（调用方刷新粮仓文案并拉邻居） */
  onOpen(): void;
  /** 选中一位邻居 */
  onVisit(playerId: number): void;
  /** 参观中点击「回家」 */
  onHome(): void;
}

export interface FarmVisitPanelHandle {
  isOpen(): boolean;
  open(): void;
  close(): void;
  toggle(): void;
  /** 每帧推进：走远自动合上 */
  tick(x: number, z: number): void;
  /** 设置木牌面板里的粮仓 / 农事册摘要 */
  setLedger(text: string): void;
  /** 邻居列表就绪 */
  setNeighbors(ids: readonly number[], notice?: string): void;
  /** 邻居列表加载中 */
  setLoading(): void;
  /** 进入 / 退出参观模式；null 表示已回家 */
  setVisiting(playerId: number | null): void;
  dispose(): void;
}

/** 自动合上的距离（米） */
const LEAVE_DISTANCE = 34;

export function mountFarmVisitPanel(
  host: HTMLElement,
  opts: FarmVisitPanelOptions,
): FarmVisitPanelHandle {
  const root = document.createElement('div');
  root.className = 'bww-farm-panel';
  root.innerHTML =
    '<button type="button" class="bww-farm-close"></button>' +
    '<div class="bww-farm-title"></div>' +
    '<div class="bww-farm-ledger"></div>' +
    '<div class="bww-farm-neighbors-label"></div>' +
    '<div class="bww-farm-neighbors"></div>' +
    '<div class="bww-farm-foot"><span class="bww-farm-tip"></span></div>';
  host.appendChild(root);

  const banner = document.createElement('div');
  banner.className = 'bww-farm-banner';
  banner.innerHTML =
    '<span class="bww-farm-banner-text"></span>' +
    '<button type="button" class="bww-farm-banner-home"></button>';
  host.appendChild(banner);

  const titleEl = root.querySelector('.bww-farm-title') as HTMLElement;
  const ledgerEl = root.querySelector('.bww-farm-ledger') as HTMLElement;
  const labelEl = root.querySelector('.bww-farm-neighbors-label') as HTMLElement;
  const listEl = root.querySelector('.bww-farm-neighbors') as HTMLElement;
  const tipEl = root.querySelector('.bww-farm-tip') as HTMLElement;
  const closeBtn = root.querySelector('.bww-farm-close') as HTMLButtonElement;
  const bannerText = banner.querySelector('.bww-farm-banner-text') as HTMLElement;
  const bannerHome = banner.querySelector('.bww-farm-banner-home') as HTMLButtonElement;

  let open = false;
  let loading = false;
  let ledger = '';
  let notice = '';
  let neighbors: number[] = [];
  let visiting: number | null = null;

  const render = (): void => {
    const isVisiting = visiting !== null;
    titleEl.textContent = isVisiting ? ct('邻居的农庄') : ct('南郊农庄');
    ledgerEl.textContent = isVisiting ? ct('参观中：可帮邻居浇水，成熟的菜可以偷一份') : ledger;
    closeBtn.textContent = ct('合上');
    tipEl.textContent = isVisiting
      ? ct('走到菜畦边，按 E 帮忙浇水或偷菜')
      : ct('走到菜畦边按 E 播种 / 浇水 / 收获');

    labelEl.hidden = isVisiting;
    listEl.hidden = isVisiting;
    listEl.replaceChildren();
    if (!isVisiting) {
      labelEl.textContent = ctf('去邻居家（{n}）', { n: neighbors.length });
      if (loading) {
        const loadingEl = document.createElement('div');
        loadingEl.className = 'bww-farm-notice';
        loadingEl.textContent = ct('正在找邻居…');
        listEl.appendChild(loadingEl);
      } else if (neighbors.length === 0) {
        const emptyEl = document.createElement('div');
        emptyEl.className = 'bww-farm-notice';
        emptyEl.textContent = notice || ct('附近还没有其他农庄');
        listEl.appendChild(emptyEl);
      } else {
        for (const id of neighbors) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'bww-farm-neighbor';
          btn.textContent = ctf('邻居 #{id}', { id });
          btn.addEventListener('click', () => opts.onVisit(id));
          listEl.appendChild(btn);
        }
      }
    }

    banner.classList.toggle('bww-open', isVisiting);
    banner.setAttribute('aria-hidden', String(!isVisiting));
    if (visiting !== null) {
      bannerText.textContent = ctf('正在参观 邻居 #{id} 的农庄', { id: visiting });
    }
    bannerHome.textContent = ct('回家');
  };

  const unlock = subscribeUiLanguage(render);

  const setOpen = (value: boolean): void => {
    if (open === value) return;
    open = value;
    root.classList.toggle('bww-open', open);
    root.setAttribute('aria-hidden', String(!open));
    if (open) {
      render();
      opts.onOpen();
    }
  };

  closeBtn.addEventListener('click', () => setOpen(false));
  bannerHome.addEventListener('click', () => opts.onHome());

  root.setAttribute('aria-hidden', 'true');
  render();

  return {
    isOpen: () => open,
    open: () => setOpen(true),
    close: () => setOpen(false),
    toggle: () => setOpen(!open),
    tick(x: number, z: number) {
      if (!open) return;
      if (Math.hypot(opts.x - x, opts.z - z) > LEAVE_DISTANCE) setOpen(false);
    },
    setLedger(text: string) {
      ledger = text;
      if (!visiting) ledgerEl.textContent = text;
    },
    setNeighbors(ids: readonly number[], nextNotice = '') {
      neighbors = [...new Set(ids.filter((id) => Number.isFinite(id) && id > 0))];
      notice = nextNotice;
      loading = false;
      if (open) render();
    },
    setLoading() {
      loading = true;
      notice = '';
      if (open) render();
    },
    setVisiting(playerId: number | null) {
      // 只有「刚进入某位邻居家」才收起面板；参观中再次刷新同一家时保持展开，
      // 否则木牌面板会在 loadFarmPanel 的回调里刚打开就被自己关掉。
      const entered = playerId !== null && playerId !== visiting;
      visiting = playerId;
      if (entered && open) setOpen(false);
      render();
    },
    dispose() {
      unlock();
      root.remove();
      banner.remove();
    },
  };
}

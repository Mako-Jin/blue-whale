/**
 * 典籍面板（P3.7）：学园阅读案前按 E 翻开的《蓝鲸城志》。
 *
 * <p>与观戏 HUD 同一套做法：DOM 由 3D 主循环挂载与显隐，样式在 {@code index.css}
 * 的 {@code .bww-classic-*}。翻页只走按钮（方向键要留给走路），Esc 由城市统一
 * 收面板；走远 34 米自动合上，避免人已回到环路、书还浮在屏上。</p>
 */

import { ct, ctf } from './city-terms';
import { pageText, type ClassicBook } from './classic';
import { getUiLanguage, subscribeUiLanguage, type WorldLanguage } from './uiLang';

export interface ClassicPanelOptions {
  /** 阅读案交互点；离开 34 米自动合上 */
  x: number;
  z: number;
  /** 打开时是否已阅（显示角标） */
  read: boolean;
  /** 首次翻到最后一页时回调（去重交给调用方） */
  onFinish?: () => void;
}

export interface ClassicPanelHandle {
  isOpen(): boolean;
  open(): void;
  close(): void;
  toggle(): void;
  setRead(read: boolean): void;
  /** 每帧推进：走远自动合上 */
  tick(x: number, z: number): void;
  dispose(): void;
}

/** 自动合上的距离（米） */
const LEAVE_DISTANCE = 34;

function langOf(language: WorldLanguage): 'zh' | 'en' {
  return language === 'en-US' ? 'en' : 'zh';
}

export function mountClassicPanel(
  host: HTMLElement,
  book: ClassicBook,
  opts: ClassicPanelOptions,
): ClassicPanelHandle {
  const root = document.createElement('div');
  root.className = 'bww-classic-panel';
  root.innerHTML =
    '<button type="button" class="bww-classic-close"></button>' +
    '<span class="bww-classic-badge" hidden></span>' +
    '<div class="bww-classic-title"></div>' +
    '<div class="bww-classic-body"></div>' +
    '<div class="bww-classic-foot">' +
    '<button type="button" class="bww-classic-prev"></button>' +
    '<span class="bww-classic-page"></span>' +
    '<button type="button" class="bww-classic-next"></button>' +
    '</div>';
  host.appendChild(root);

  const titleEl = root.querySelector('.bww-classic-title') as HTMLElement;
  const bodyEl = root.querySelector('.bww-classic-body') as HTMLElement;
  const pageEl = root.querySelector('.bww-classic-page') as HTMLElement;
  const prev = root.querySelector('.bww-classic-prev') as HTMLButtonElement;
  const next = root.querySelector('.bww-classic-next') as HTMLButtonElement;
  const closeBtn = root.querySelector('.bww-classic-close') as HTMLButtonElement;
  const badge = root.querySelector('.bww-classic-badge') as HTMLElement;

  let open = false;
  let page = 0;
  let read = opts.read;
  let finished = false;

  const total = book.pages.length;

  const render = (): void => {
    const lang = langOf(getUiLanguage());
    titleEl.textContent = book.title[lang];
    bodyEl.textContent = pageText(book, page, lang);
    pageEl.textContent = ctf('第 {page} / {total} 页', { page: page + 1, total });
    prev.disabled = page <= 0;
    next.disabled = page >= total - 1;
    prev.textContent = ct('上一页');
    next.textContent = ct('下一页');
    closeBtn.textContent = ct('合上');
    badge.textContent = ct('已阅');
    badge.hidden = !read;
  };

  const unlock = subscribeUiLanguage(render);

  const setOpen = (value: boolean): void => {
    if (open === value) return;
    open = value;
    root.classList.toggle('bww-open', open);
    root.setAttribute('aria-hidden', String(!open));
    if (open) {
      page = 0;
      finished = false;
      render();
    }
  };

  prev.addEventListener('click', () => {
    page = Math.max(0, page - 1);
    render();
  });
  next.addEventListener('click', () => {
    page = Math.min(total - 1, page + 1);
    render();
    if (!finished && page === total - 1) {
      finished = true;
      opts.onFinish?.();
    }
  });
  closeBtn.addEventListener('click', () => setOpen(false));

  root.setAttribute('aria-hidden', 'true');
  render();

  return {
    isOpen: () => open,
    open: () => setOpen(true),
    close: () => setOpen(false),
    toggle: () => setOpen(!open),
    setRead(value: boolean) {
      read = value;
      badge.hidden = !read;
    },
    tick(x: number, z: number) {
      if (!open) return;
      if (Math.hypot(opts.x - x, opts.z - z) > LEAVE_DISTANCE) setOpen(false);
    },
    dispose() {
      unlock();
      root.remove();
    },
  };
}

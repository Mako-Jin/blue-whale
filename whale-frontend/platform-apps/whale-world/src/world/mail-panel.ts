/**
 * 驿馆信匣面板（P3.5）：信匣前按 E 展开的寄信面板。
 *
 * <p>与典籍面板同一套做法：DOM 由 3D 主循环挂载与显隐，样式在 {@code index.css}
 * 的 {@code .bww-mail-*}。面板只负责「选收信人 / 看草稿 / 合上」，真正的存档
 * 写入与提示由调用方在 {@code onSend} 里完成；走远 34 米自动合上。</p>
 */

import { ct, ctf } from './city-terms';
import { MAIL_DRAFT, MAIL_RECIPIENTS } from './mail';
import { getUiLanguage, subscribeUiLanguage, type WorldLanguage } from './uiLang';

export interface MailPanelOptions {
  /** 信匣交互点；离开 34 米自动合上 */
  x: number;
  z: number;
  /** 已寄数量（打开时初值） */
  sent: number;
  /** 点一枚名签：交给调用方写入信件并弹提示 */
  onSend(to: string): void;
}

export interface MailPanelHandle {
  isOpen(): boolean;
  open(): void;
  close(): void;
  toggle(): void;
  setSent(count: number): void;
  /** 每帧推进：走远自动合上 */
  tick(x: number, z: number): void;
  dispose(): void;
}

/** 自动合上的距离（米） */
const LEAVE_DISTANCE = 34;

function langOf(language: WorldLanguage): 'zh' | 'en' {
  return language === 'en-US' ? 'en' : 'zh';
}

export function mountMailPanel(host: HTMLElement, opts: MailPanelOptions): MailPanelHandle {
  const root = document.createElement('div');
  root.className = 'bww-mail-panel';
  root.innerHTML =
    '<button type="button" class="bww-mail-close"></button>' +
    '<div class="bww-mail-title"></div>' +
    '<div class="bww-mail-draft-label"></div>' +
    '<div class="bww-mail-draft"></div>' +
    '<div class="bww-mail-recipients"></div>' +
    '<div class="bww-mail-foot"><span class="bww-mail-count"></span></div>';
  host.appendChild(root);

  const titleEl = root.querySelector('.bww-mail-title') as HTMLElement;
  const draftLabelEl = root.querySelector('.bww-mail-draft-label') as HTMLElement;
  const draftEl = root.querySelector('.bww-mail-draft') as HTMLElement;
  const listEl = root.querySelector('.bww-mail-recipients') as HTMLElement;
  const countEl = root.querySelector('.bww-mail-count') as HTMLElement;
  const closeBtn = root.querySelector('.bww-mail-close') as HTMLButtonElement;

  const buttons: HTMLButtonElement[] = [];
  for (const recipient of MAIL_RECIPIENTS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bww-mail-recipient';
    btn.dataset.to = recipient.id;
    btn.innerHTML =
      '<span class="bww-mail-recipient-name"></span>' +
      '<span class="bww-mail-recipient-from"></span>';
    btn.addEventListener('click', () => opts.onSend(recipient.id));
    listEl.appendChild(btn);
    buttons.push(btn);
  }

  let open = false;
  let sent = opts.sent;

  const render = (): void => {
    const lang = langOf(getUiLanguage());
    titleEl.textContent = ct('驿馆信匣');
    draftLabelEl.textContent = ct('草稿');
    draftEl.textContent = MAIL_DRAFT[lang];
    closeBtn.textContent = ct('合上');
    countEl.textContent = ctf('已寄 {count} 封', { count: sent });
    MAIL_RECIPIENTS.forEach((recipient, index) => {
      const btn = buttons[index];
      const nameEl = btn.querySelector('.bww-mail-recipient-name') as HTMLElement;
      const fromEl = btn.querySelector('.bww-mail-recipient-from') as HTMLElement;
      nameEl.textContent = ctf('寄给 {name}', { name: ct(recipient.name) });
      fromEl.textContent = ct(recipient.from);
    });
  };

  const unlock = subscribeUiLanguage(render);

  const setOpen = (value: boolean): void => {
    if (open === value) return;
    open = value;
    root.classList.toggle('bww-open', open);
    root.setAttribute('aria-hidden', String(!open));
    if (open) render();
  };

  closeBtn.addEventListener('click', () => setOpen(false));

  root.setAttribute('aria-hidden', 'true');
  render();

  return {
    isOpen: () => open,
    open: () => setOpen(true),
    close: () => setOpen(false),
    toggle: () => setOpen(!open),
    setSent(value: number) {
      sent = value;
      countEl.textContent = ctf('已寄 {count} 封', { count: sent });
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

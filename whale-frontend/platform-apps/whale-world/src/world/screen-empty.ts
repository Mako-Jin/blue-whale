/**
 * 屏风页空态卡片（P5.2 债务清理：从 `screenpage.ts` 抽出）。
 *
 * <p>以前这里只有一个居中的字符串加一个按钮，占着整块纸面却只有一行字——
 * 在 3D 里被放大到两三米宽，"未登录"三个小字飘在大白板中间，看着就像
 * 页面没加载完。告示纸的规矩是：先说为什么，再说怎么办。所以做成一张
 * 有封记、有标题、有一句说明的短牍。</p>
 *
 * <p>封记用纯 CSS 画（一个空心方印加一道横线），不放汉字——屏风支持中英
 * 双语，印面若要写字就得进词表，而"凭/空"这种单字翻成英文反而更怪。</p>
 *
 * <p>模块不直接摸 `document`：建元素走注入的工厂，词表也由调用方传入，
 * 这样状态 → 文案 → 卡片结构可以在 node 环境直接断言。</p>
 */

/** 列表状态：ready 与 empty 分开，是为了区分"没查到"与"没数据" */
export type ListState = 'idle' | 'loading' | 'ready' | 'empty' | 'denied' | 'error';

/** 建元素工厂（与 screenpage 的 `h` 同签名） */
export type CreateElement = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  text?: string,
) => HTMLElementTagNameMap[K];

export interface EmptyCardDeps {
  /** 当前列表状态 */
  state: ListState;
  /** 是否已判定缺权限（与 state 分开：loading 时也可能提前知道没权限） */
  denied: boolean;
  /** 最近一次列表错误（可能为空） */
  error: string;
  /** 点「重试」时重新拉列表 */
  retry: () => void;
  create: CreateElement;
  /** 词条翻译 */
  t: (text: string) => string;
  /** 带占位符的词条翻译 */
  tf: (pattern: string, vars: Record<string, string | number>) => string;
}

/** 空态标题：先判权限，再按状态给"为什么" */
export function emptyText({ state, denied, error, t, tf }: EmptyCardDeps): string {
  if (denied) return t('无此殿凭据 · 请联系主事申请权限');
  switch (state) {
    case 'loading':
      return t('问询中…');
    case 'error':
      return tf('未能取到列表：{reason}', { reason: t(error) });
    case 'denied':
      return error ? t(error) : t('无此殿凭据');
    case 'empty':
      return t('没有符合条件的记录');
    default:
      return t('暂无数据');
  }
}

/** 空态卡片：封记 + 标题；错误/缺权限时再补一句说明与「重试」 */
export function emptyCard(deps: EmptyCardDeps): HTMLElement {
  const { state, denied, create, t, retry } = deps;
  const card = create('div', 'bwsp-empty-card');
  card.appendChild(create('div', 'bwsp-empty-mark'));
  card.appendChild(create('div', 'bwsp-empty-title', emptyText(deps)));
  if (state === 'error' || state === 'denied') {
    card.appendChild(
      create(
        'div',
        'bwsp-empty-hint',
        denied ? t('登名入城后即可查阅此殿台账') : t('稍后再试，或刷新此屏'),
      ),
    );
    const retryBtn = create('button', 'bwsp-btn', t('重试'));
    retryBtn.type = 'button';
    retryBtn.addEventListener('click', () => retry());
    card.appendChild(retryBtn);
  }
  return card;
}

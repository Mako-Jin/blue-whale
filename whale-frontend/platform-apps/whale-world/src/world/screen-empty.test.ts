/**
 * 屏风页空态卡片（P5.2 债务清理）。
 *
 * <p>拆出来时顺手把「状态 → 文案 → 结构」全部收成纯函数：错误与缺权限都要
 * 给一句说明与「重试」，空白/加载态只留封记与标题。这里用替身元素断言，
 * 不依赖 jsdom。</p>
 */
import { describe, expect, it } from 'vitest';
import { emptyCard, emptyText, type CreateElement } from './screen-empty';

class FakeNode {
  tag: string;
  className = '';
  textContent: string | null = '';
  type = '';
  children: FakeNode[] = [];
  private listeners: (() => void)[] = [];

  constructor(tag: string) {
    this.tag = tag;
  }

  appendChild(child: FakeNode): FakeNode {
    this.children.push(child);
    return child;
  }

  addEventListener(_type: string, fn: () => void): void {
    this.listeners.push(fn);
  }

  click(): void {
    this.listeners.forEach((fn) => fn());
  }

  find(cls: string): FakeNode | undefined {
    return this.children.find((child) => child.className === cls);
  }
}

const create = ((tag: string, cls?: string, text?: string) => {
  const node = new FakeNode(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}) as unknown as CreateElement;

function card(
  state: Parameters<typeof emptyText>[0]['state'],
  denied = false,
  error = '',
  onRetry = () => {},
) {
  return emptyCard({
    state,
    denied,
    error,
    retry: onRetry,
    create,
    t: (text) => text,
    tf: (pattern, vars) => pattern.replace('{reason}', String(vars.reason)),
  }) as unknown as FakeNode;
}

describe('screen-empty 空态卡片', () => {
  it('缺权限优先于错误态：标题、说明与重试齐全', () => {
    const node = card('error', true, '未登录');
    expect(node.find('bwsp-empty-mark')).toBeTruthy();
    expect(node.find('bwsp-empty-title')?.textContent).toBe('无此殿凭据 · 请联系主事申请权限');
    expect(node.find('bwsp-empty-hint')?.textContent).toBe('登名入城后即可查阅此殿台账');
    expect(node.find('bwsp-btn')?.tag).toBe('button');
  });

  it('错误态带出原因，点重试只回调一次', () => {
    let retried = 0;
    const node = card('error', false, '网络超时', () => {
      retried++;
    });
    expect(node.find('bwsp-empty-title')?.textContent).toBe('未能取到列表：网络超时');
    expect(node.find('bwsp-empty-hint')?.textContent).toBe('稍后再试，或刷新此屏');
    const retry = node.find('bwsp-btn');
    expect(retry?.type).toBe('button');
    retry?.click();
    expect(retried).toBe(1);
  });

  it('缺权限但未 deny：标题取服务端错误，说明仍提示稍后再试', () => {
    const node = card('denied', false, '无此殿凭据');
    expect(node.find('bwsp-empty-title')?.textContent).toBe('无此殿凭据');
    expect(node.find('bwsp-empty-hint')?.textContent).toBe('稍后再试，或刷新此屏');
    expect(node.find('bwsp-btn')).toBeTruthy();
  });

  it('空数据只剩封记与标题，不出现重试', () => {
    const node = card('empty');
    expect(node.find('bwsp-empty-title')?.textContent).toBe('没有符合条件的记录');
    expect(node.find('bwsp-empty-hint')).toBeUndefined();
    expect(node.find('bwsp-btn')).toBeUndefined();
    expect(node.children).toHaveLength(2);
  });

  it('加载与空闲态标题分开', () => {
    expect(card('loading').find('bwsp-empty-title')?.textContent).toBe('问询中…');
    expect(card('idle').find('bwsp-empty-title')?.textContent).toBe('暂无数据');
  });
});

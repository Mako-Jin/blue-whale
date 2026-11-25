// 三维展示场景的语言回归：HUD / 标题 / 加载态断言英文态零中文。
//
// 场景本体挂 three：jsdom 没有 WebGL，scene/world 与 scene/loader 全部打桩，
// 只留真实 React 树参与文案断言。应用不连后端，无需取数桩。

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import App from './App';
import { I18nProvider } from './i18n';

// ---- 场景打桩（jsdom 无 WebGL；只保留 App 消费的调用形状） ----
vi.mock('./scene/world', () => ({
  createShowcase: () => ({
    setTime: () => undefined,
    setPreset: () => undefined,
    setQuality: () => undefined,
    dispose: () => undefined,
  }),
}));

vi.mock('./scene/loader', () => ({
  loadAssets: async () => ({}) as Record<string, never>,
}));

function cjkHits(root: HTMLElement): string[] {
  const found = new Set<string>();
  const collect = (value: string) => {
    for (const token of value.match(/[^\s]*[\u4e00-\u9fff][^\s]*/g) ?? []) {
      found.add(token);
    }
  };
  // 语言按钮显示目标语言的自称（endonym）：英文态下的「中文」是刻意保留的，
  // 与共享包 EN_ENDONYMS 同口径——从克隆树里先摘掉这个按钮再整体扫描，
  // 否则父容器的 textContent 仍会把它拼进来；其余元素的文本与属性全查。
  const body = root.cloneNode(true) as HTMLElement;
  body.querySelectorAll('[data-action="lang"]').forEach((node) => node.remove());
  collect(body.textContent ?? '');
  body.querySelectorAll('*').forEach((node) => {
    Array.from(node.attributes).forEach((attr) => collect(attr.value));
  });
  return [...found];
}

function seedSession(language: 'zh-CN' | 'en-US') {
  window.localStorage.setItem('whale-admin-lang', language);
}

function renderShowcase(language: 'zh-CN' | 'en-US') {
  seedSession(language);
  return render(
    <I18nProvider>
      <App />
    </I18nProvider>,
  );
}

describe('三维展示场景语言', () => {
  it('英文态整页零中文（HUD、标题、加载态、含属性）', async () => {
    const { container } = renderShowcase('en-US');
    await screen.findByText('Dusk');
    expect(screen.getByText('Quality')).toBeTruthy();
    expect(screen.getByText('Overview')).toBeTruthy();
    expect(screen.getByText('BlueWhale · River Ford')).toBeTruthy();
    const hits = cjkHits(container);
    expect(hits, `英文态仍有中文：${hits.join(' / ')}`).toEqual([]);
  });

  it('中文态仍是中文（防止「一律英文」式假通过）', async () => {
    const { container } = renderShowcase('zh-CN');
    await screen.findByText('黄昏');
    expect(screen.getByText('画质')).toBeTruthy();
    expect(screen.getByText('蓝鲸 · 河谷渡口')).toBeTruthy();
    expect(/[\u4e00-\u9fff]/.test(container.textContent ?? '')).toBe(true);
  });

  it('HUD 语言按钮切换后文案即时跟随', async () => {
    renderShowcase('zh-CN');
    await screen.findByText('黄昏');
    fireEvent.click(screen.getByText('EN'));
    await screen.findByText('Dusk');
    expect(screen.queryByText('黄昏')).toBeNull();
    expect(screen.getByText('Quality')).toBeTruthy();
  });
});

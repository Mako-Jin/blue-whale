// 布局与写信弹窗的语言回归：英文态下整页不得残留中文。
//
// 断言用「整棵 DOM 的 textContent 不含 CJK」而不是逐条比对文案——逐条比对只能
// 覆盖写测试的人想到的那几条，而漏掉的那条正是用户会看到的那条。

import { App as AntdApp } from 'antd';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import ComposeModal from '../components/ComposeModal';
import { AntdLocaleProvider, I18nProvider } from '../i18n';
import MailLayout from './MailLayout';

// 布局里挂了 LocalePreferenceSync：不打桩会去打真实网关（jsdom 里连不上，噪声掩盖断言）
vi.mock('../api/userConfig', () => ({
  listUserConfig: vi.fn(() => Promise.resolve([])),
  saveUserConfig: vi.fn(() => Promise.resolve()),
}));

const CJK = /[\u4e00-\u9fff]/;

/**
 * 切换语言后再渲染：直接写 localStorage，Provider 挂载时现读。
 *
 * 名字刻意不叫 useLang——它不是 hook（不订阅、不返回状态），叫 use* 会被
 * react-hooks/rules-of-hooks 当成 hook 在普通函数里调用来报错。
 *
 * @param language 目标语言
 */
function selectLanguage(language: 'zh-CN' | 'en-US') {
  window.localStorage.setItem('whale-admin-lang', language);
}

function renderLayout(language: 'zh-CN' | 'en-US') {
  selectLanguage(language);
  return render(
    <I18nProvider>
      <AntdLocaleProvider>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route element={<MailLayout />}>
              <Route index element={<div>content</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AntdLocaleProvider>
    </I18nProvider>,
  );
}

function renderCompose(language: 'zh-CN' | 'en-US') {
  selectLanguage(language);
  return render(
    <I18nProvider>
      <AntdLocaleProvider>
        <AntdApp>
          <ComposeModal
            open
            accounts={[{ id: 1, email: 'a@example.com', displayName: 'Team' } as never]}
            onClose={() => undefined}
            onChanged={() => undefined}
          />
        </AntdApp>
      </AntdLocaleProvider>
    </I18nProvider>,
  );
}

describe('MailLayout', () => {
  it('中文态渲染导航与标题', () => {
    renderLayout('zh-CN');
    expect(screen.getByText('账号设置')).toBeTruthy();
  });

  it('英文态整页零中文（导航、标题、切换器）', async () => {
    const { container } = renderLayout('en-US');
    await waitFor(() => expect(screen.getByText('Accounts')).toBeTruthy());
    expect(CJK.test(container.textContent ?? '')).toBe(false);
  });
});

describe('ComposeModal', () => {
  // 弹窗挂在 document.body 的 portal 上，render() 返回的 container 是空的——
  // 断言必须扫 body，否则"零中文"与"含 Send"两条会一起空过或一起假失败。
  const bodyText = () => document.body.textContent ?? '';

  it('英文态整页零中文（标题、字段标签、提示、按钮）', async () => {
    renderCompose('en-US');
    await waitFor(() => expect(screen.getByText('New mail')).toBeTruthy());
    expect(bodyText()).toContain('Send');
    expect(bodyText()).toContain('Save draft');
    expect(CJK.test(bodyText())).toBe(false);
  });

  it('中文态仍是中文（防止"一律英文"式的假通过）', async () => {
    renderCompose('zh-CN');
    await waitFor(() => expect(screen.getByText('写邮件')).toBeTruthy());
    expect(bodyText()).toContain('发送');
    expect(CJK.test(bodyText())).toBe(true);
  });
});

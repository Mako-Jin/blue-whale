// 基座语言偏好接线：切换器落库 ui.locale、登录后同步读服务端值。
//
// 为什么在基座测：落库能力在共享包里已有单测，这里守的是「接线没接错」——
// 网关必须指向 /auth/v1/user-config 的封装，而不是被误接成通知偏好 notify.*。

import { render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { listUserConfig, saveUserConfig } from '../api/userConfig';
import { I18nProvider, LocalePreferenceSync, persistLocale } from './index';

vi.mock('../api/userConfig', () => ({
  listUserConfig: vi.fn(),
  saveUserConfig: vi.fn(),
}));

const listMock = vi.mocked(listUserConfig);
const saveMock = vi.mocked(saveUserConfig);

beforeEach(() => {
  vi.resetAllMocks();
  window.localStorage.clear();
});

describe('基座语言偏好', () => {
  it('persistLocale 按 JSON 字符串写入 ui.locale（后端强制合法 JSON）', async () => {
    saveMock.mockResolvedValue(undefined);
    await persistLocale('en-US');
    expect(saveMock).toHaveBeenCalledWith('ui.locale', '"en-US"');
  });

  it('LocalePreferenceSync 按 ui.locale 前缀读取服务端偏好', async () => {
    listMock.mockResolvedValue([]);
    render(
      <I18nProvider>
        <LocalePreferenceSync />
      </I18nProvider>,
    );
    await waitFor(() => expect(listMock).toHaveBeenCalledWith('ui.locale'));
  });

  it('服务端有偏好时切换当前语言（子应用经广播跟随）', async () => {
    window.localStorage.setItem('whale-admin-lang', 'zh-CN');
    listMock.mockResolvedValue([{ configKey: 'ui.locale', configValue: 'en-US' }]);
    render(
      <I18nProvider>
        <LocalePreferenceSync />
      </I18nProvider>,
    );
    await waitFor(() => expect(window.localStorage.getItem('whale-admin-lang')).toBe('en-US'));
    expect(saveMock).not.toHaveBeenCalled();
  });
});

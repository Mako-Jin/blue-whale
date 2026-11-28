// 语言偏好服务端闭环：切换即落库 ui.locale，登录后以服务端值校正本地。
//
// 实现自 2026-11-28 起在共享包 @bluewhale/whale-common-i18n，本文件只验证
// 「admin 的网关接线」与三条同步分支。共享包内部的失败语义由那边单测覆盖。
import { loadRemoteLocale, UI_LOCALE_CONFIG_KEY } from '@bluewhale/whale-common-i18n';
import { render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { listUserConfig, saveUserConfig } from '../api/userConfig';
import { I18nProvider, LocalePreferenceSync, persistLocale } from './index';
import { detectLanguage } from './language';

vi.mock('../api/userConfig', () => ({
  listUserConfig: vi.fn(),
  saveUserConfig: vi.fn(),
}));

const listMock = vi.mocked(listUserConfig);
const saveMock = vi.mocked(saveUserConfig);

/** admin 注入的用户配置网关（与 i18n/index.tsx 内的接线同构） */
const gateway = {
  list: (prefix?: string) => listUserConfig(prefix),
  save: (configKey: string, configValue: string) => saveUserConfig(configKey, configValue),
};

describe('localePreference', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    window.localStorage.clear();
  });

  it('persistLocale 按 JSON 字符串写入 ui.locale（后端强制合法 JSON）', async () => {
    saveMock.mockResolvedValue(undefined);
    await persistLocale('en-US');
    expect(saveMock).toHaveBeenCalledWith(UI_LOCALE_CONFIG_KEY, '"en-US"');
  });

  it('persistLocale 吞掉写入失败，不阻断本地切换', async () => {
    saveMock.mockRejectedValue(new Error('offline'));
    await expect(persistLocale('en-US')).resolves.toBeUndefined();
  });

  it('loadRemoteLocale 归一化服务端值，缺失或非法返回 null', async () => {
    listMock.mockResolvedValueOnce([{ configKey: 'ui.locale', configValue: 'en-GB' }]);
    expect(await loadRemoteLocale(gateway)).toBe('en-US');

    listMock.mockResolvedValueOnce([]);
    expect(await loadRemoteLocale(gateway)).toBeNull();

    listMock.mockResolvedValueOnce([{ configKey: 'ui.locale', configValue: 'fr-FR' }]);
    expect(await loadRemoteLocale(gateway)).toBeNull();
  });
});

describe('LocalePreferenceSync', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    window.localStorage.clear();
  });

  it('服务端有偏好时以服务端为准并缓存到本地', async () => {
    window.localStorage.setItem('whale-admin-lang', 'zh-CN');
    listMock.mockResolvedValue([{ configKey: 'ui.locale', configValue: 'en-US' }]);

    render(
      <I18nProvider>
        <LocalePreferenceSync />
      </I18nProvider>,
    );

    await waitFor(() => expect(detectLanguage()).toBe('en-US'));
    expect(saveMock).not.toHaveBeenCalled();
  });

  it('服务端无偏好时上提本地显式选择', async () => {
    window.localStorage.setItem('whale-admin-lang', 'en-US');
    listMock.mockResolvedValue([]);
    saveMock.mockResolvedValue(undefined);

    render(
      <I18nProvider>
        <LocalePreferenceSync />
      </I18nProvider>,
    );

    await waitFor(() => expect(saveMock).toHaveBeenCalledWith('ui.locale', '"en-US"'));
  });

  it('服务端无偏好且本地无显式选择时不写默认值', async () => {
    listMock.mockResolvedValue([]);

    render(
      <I18nProvider>
        <LocalePreferenceSync />
      </I18nProvider>,
    );

    await waitFor(() => expect(listMock).toHaveBeenCalled());
    expect(saveMock).not.toHaveBeenCalled();
  });
});

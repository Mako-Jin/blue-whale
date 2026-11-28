/**
 * 语言偏好闭环测试：`ui.locale` 的读写、失败语义，以及登录后「服务端优先」的三条分支。
 *
 * <p>挡的是历史缺陷：只有 admin 落库，基座与子应用切换只写 localStorage，换设备后
 * 语言回到默认；以及「服务端无配置时把默认中文写上去」，把默认值固化成了用户偏好。</p>
 */

import { fireEvent, render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createI18n } from './createI18n';
import { detectLanguage } from './language';
import {
  createLocalePreference,
  hasExplicitLocalLocale,
  loadRemoteLocale,
  persistLocale,
  UI_LOCALE_CONFIG_KEY,
  type UserConfigGateway,
} from './localePreference';

const listMock = vi.fn<UserConfigGateway['list']>();
const saveMock = vi.fn<UserConfigGateway['save']>();

const gateway: UserConfigGateway = {
  list: (prefix) => listMock(prefix),
  save: (key, value) => saveMock(key, value),
};

const { I18nProvider, useI18n } = createI18n({
  'zh-CN': { 'shell.title': '外壳' },
  'en-US': { 'shell.title': 'Shell' },
});

const { LocalePreferenceSync, persistLocale: persist } = createLocalePreference(
  useI18n,
  gateway,
);

/** 把同步组件挂在 Provider 里渲染 */
function renderSync() {
  return render(
    <I18nProvider>
      <LocalePreferenceSync />
    </I18nProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  window.localStorage.clear();
});

describe('persistLocale', () => {
  it('把选择按 JSON 字符串写入 ui.locale（后端强制合法 JSON）', async () => {
    saveMock.mockResolvedValue(undefined);
    await persistLocale(gateway, 'en-US');
    expect(saveMock).toHaveBeenCalledWith(UI_LOCALE_CONFIG_KEY, '"en-US"');
  });

  it('写入失败只吞掉，不阻断本地切换', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    saveMock.mockRejectedValue(new Error('offline'));
    await expect(persistLocale(gateway, 'en-US')).resolves.toBeUndefined();
    // 静默失败会让「值被后端拒掉」这类问题长期看不见，必须留痕
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('工厂返回的薄封装与直调等价', async () => {
    saveMock.mockResolvedValue(undefined);
    await persist('zh-CN');
    expect(saveMock).toHaveBeenCalledWith(UI_LOCALE_CONFIG_KEY, '"zh-CN"');
  });
});

describe('loadRemoteLocale', () => {
  it('解析 JSON 字符串（现写入口径）', async () => {
    listMock.mockResolvedValue([{ configKey: 'ui.locale', configValue: '"en-US"' }]);
    expect(await loadRemoteLocale(gateway)).toBe('en-US');
  });

  it('解析 JSON 对象（与 auth UserLocaleResolver 同口径）', async () => {
    listMock.mockResolvedValue([{ configKey: 'ui.locale', configValue: '{"locale":"en-US"}' }]);
    expect(await loadRemoteLocale(gateway)).toBe('en-US');
  });

  it('兼容旧版裸标签并归一化（en-GB → en-US）', async () => {
    listMock.mockResolvedValue([{ configKey: 'ui.locale', configValue: 'en-GB' }]);
    expect(await loadRemoteLocale(gateway)).toBe('en-US');
  });

  it('未配置或非法值返回 null', async () => {
    listMock.mockResolvedValueOnce([]);
    expect(await loadRemoteLocale(gateway)).toBeNull();

    listMock.mockResolvedValueOnce([{ configKey: 'ui.locale', configValue: '"fr-FR"' }]);
    expect(await loadRemoteLocale(gateway)).toBeNull();

    listMock.mockResolvedValueOnce([{ configKey: 'ui.locale' }]);
    expect(await loadRemoteLocale(gateway)).toBeNull();

    listMock.mockResolvedValueOnce([{ configKey: 'ui.locale', configValue: '{"locale":1}' }]);
    expect(await loadRemoteLocale(gateway)).toBeNull();
  });

  it('按 ui.locale 前缀查询', async () => {
    listMock.mockResolvedValue([]);
    await loadRemoteLocale(gateway);
    expect(listMock).toHaveBeenCalledWith(UI_LOCALE_CONFIG_KEY);
  });
});

describe('hasExplicitLocalLocale', () => {
  it('本地无记录时为 false，有合法记录时为 true', () => {
    expect(hasExplicitLocalLocale()).toBe(false);
    window.localStorage.setItem('whale-admin-lang', 'en-US');
    expect(hasExplicitLocalLocale()).toBe(true);
  });
});

describe('LocalePreferenceSync', () => {
  it('服务端有偏好时以服务端为准', async () => {
    window.localStorage.setItem('whale-admin-lang', 'zh-CN');
    listMock.mockResolvedValue([{ configKey: 'ui.locale', configValue: '"en-US"' }]);

    renderSync();

    await waitFor(() => expect(detectLanguage()).toBe('en-US'));
    expect(saveMock).not.toHaveBeenCalled();
  });

  it('服务端无偏好时上提本地显式选择', async () => {
    window.localStorage.setItem('whale-admin-lang', 'en-US');
    listMock.mockResolvedValue([]);
    saveMock.mockResolvedValue(undefined);

    renderSync();

    await waitFor(() => expect(saveMock).toHaveBeenCalledWith('ui.locale', '"en-US"'));
  });

  it('服务端无偏好且本地无显式选择时不写默认值', async () => {
    listMock.mockResolvedValue([]);

    renderSync();

    await waitFor(() => expect(listMock).toHaveBeenCalled());
    expect(saveMock).not.toHaveBeenCalled();
  });

  it('读取失败保持本地语言', async () => {
    window.localStorage.setItem('whale-admin-lang', 'zh-CN');
    listMock.mockRejectedValue(new Error('unauthorized'));

    renderSync();

    await waitFor(() => expect(listMock).toHaveBeenCalled());
    expect(detectLanguage()).toBe('zh-CN');
    expect(saveMock).not.toHaveBeenCalled();
  });

  it('请求返回前用户已手动切换时不用服务端旧值覆盖', async () => {
    window.localStorage.setItem('whale-admin-lang', 'zh-CN');
    let resolveList!: (items: Array<{ configKey: string; configValue?: string }>) => void;
    listMock.mockReturnValue(
      new Promise((resolve) => {
        resolveList = resolve;
      }),
    );

    function Harness() {
      const { setLanguage } = useI18n();
      return (
        <>
          <LocalePreferenceSync />
          <button type="button" onClick={() => setLanguage('en-US')}>
            switch
          </button>
        </>
      );
    }

    const { getByRole } = render(
      <I18nProvider>
        <Harness />
      </I18nProvider>,
    );

    fireEvent.click(getByRole('button'));

    resolveList([{ configKey: 'ui.locale', configValue: 'zh-CN' }]);

    await waitFor(() => expect(detectLanguage()).toBe('en-US'));
  });
});

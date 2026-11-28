/**
 * 语言偏好的服务端闭环：切换即写入用户配置 `ui.locale`，登录后以服务端值为准。
 *
 * <p><b>为什么在共享包而不是各应用各写一份：</b>{@code ui.locale} 是全部 2D 应用
 * 共用的一份偏好——admin 顶栏、基座顶栏、子应用顶栏切的是同一个服务端配置。
 * 各自实现一遍的后果不是多写几十行，而是「A 写一个键、B 读另一个键」以及失败语义
 * 不一致（有的吞错、有的弹 toast）。此前的实际状况就是只有 admin 落库，基座与
 * 子应用切换只在 localStorage 生效，换设备后语言回到默认。</p>
 *
 * <p><b>HTTP 细节由应用注入</b>（{@link UserConfigGateway}）：各应用的请求前缀、
 * token 来源（基座内存态 / qiankun props）、网关基址都不同，包内直接 fetch 会绕过
 * 鉴权与 401 续期。共享的只是「哪个键、怎么归一化、失败怎么处理、何时同步」。</p>
 *
 * <p><b>失败语义</b>：写入失败只吞掉、不阻断切换——离线或后端异常时界面仍要能切语言，
 * 下次切换或登录同步再补写。读取失败同理，保持本地语言不打扰用户。</p>
 */

import { useEffect, useRef } from 'react';

import { LANGUAGE_STORAGE_KEY, normalizeLanguage } from './language';
import type { Language } from './types';

/** 用户配置键：与后端 UserConfigKeys.UI_LOCALE 保持一致 */
export const UI_LOCALE_CONFIG_KEY = 'ui.locale';

/** 用户配置项（字段对齐 auth UserConfigVO） */
export interface UserConfigItem {
  /** 配置键 */
  configKey: string;
  /** 配置值（后端允许为空串） */
  configValue?: string;
}

/** 应用注入的用户配置读写能力（`/auth/v1/user-config`） */
export interface UserConfigGateway {
  /** 按配置键前缀查询当前用户配置 */
  list: (prefix?: string) => Promise<UserConfigItem[]>;
  /** upsert 一条当前用户配置 */
  save: (configKey: string, configValue: string) => Promise<void>;
}

/** 本模块用到的 i18n 上下文（`createI18n` 返回的 hook 结构兼容） */
export interface LocaleContext {
  /** 当前语言 */
  language: Language;
  /** 切换语言（本地持久化 + 广播） */
  setLanguage: (language: Language) => void;
}

/**
 * 把用户显式选择写入服务端。
 *
 * @param gateway 用户配置网关
 * @param language 目标语言
 * @returns 写入结束（失败不抛，本地切换已生效）
 */
export async function persistLocale(
  gateway: UserConfigGateway,
  language: Language,
): Promise<void> {
  try {
    await gateway.save(UI_LOCALE_CONFIG_KEY, language);
  } catch {
    // 本地已生效，失败留给下次切换或登录同步重试
  }
}

/**
 * 读取服务端语言偏好。
 *
 * @param gateway 用户配置网关
 * @returns 受支持语言；未配置、非法值时为 null（请求异常向上抛，由调用方决定是否忽略）
 */
export async function loadRemoteLocale(gateway: UserConfigGateway): Promise<Language | null> {
  const items = await gateway.list(UI_LOCALE_CONFIG_KEY);
  const matched = items.find((item) => item.configKey === UI_LOCALE_CONFIG_KEY);
  return normalizeLanguage(matched?.configValue ?? null);
}

/**
 * 本地是否存在用户显式选择（用于首次登录上提，避免把默认中文固化成偏好）。
 *
 * @returns 有显式选择为 true
 */
export function hasExplicitLocalLocale(): boolean {
  return normalizeLanguage(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)) !== null;
}

/**
 * 造一套语言偏好设施：切换落库 + 登录后同步。
 *
 * <p>应用侧两处接线：切换器里 `void persistLocale(value)`；已登录的布局里挂
 * `<LocalePreferenceSync />`。</p>
 *
 * @param useI18n 应用 i18n hook（`createI18n` 的返回值）
 * @param gateway 用户配置网关
 * @returns 同步组件与落库函数
 */
export function createLocalePreference(
  useI18n: () => LocaleContext,
  gateway: UserConfigGateway,
): {
  /** 登录后校对服务端偏好并允许上提一次本地选择 */
  LocalePreferenceSync: () => null;
  /** 把语言写入服务端（失败吞掉） */
  persistLocale: (language: Language) => Promise<void>;
} {
  /**
   * 登录后的语言偏好同步：服务端 `ui.locale` 优先，首次登录把本地显式选择上提一次。
   *
   * <p>只在已登录的布局里挂载，登录页仍按 localStorage 快速渲染；两端不一致时由
   * 服务端值纠正，保证换设备、换浏览器后看到的是账号偏好，后端（通知 / 异步文案）
   * 也按同一份 user.locale 渲染。</p>
   *
   * @returns 无渲染内容
   */
  function LocalePreferenceSync(): null {
    const { language, setLanguage } = useI18n();
    const initial = useRef(language);
    const latest = useRef(language);
    latest.current = language;

    useEffect(() => {
      let cancelled = false;
      // 用户在请求返回前已手动切换时，不再用服务端旧值覆盖
      const untouched = () => latest.current === initial.current;
      void loadRemoteLocale(gateway)
        .then((remote) => {
          if (cancelled) {
            return;
          }
          if (remote) {
            if (untouched()) {
              setLanguage(remote);
            }
            return;
          }
          if (untouched() && hasExplicitLocalLocale()) {
            void persistLocale(gateway, initial.current);
          }
        })
        .catch(() => {
          // 读取失败保持本地语言，不打扰用户
        });
      return () => {
        cancelled = true;
      };
      // gateway 由应用在模块级创建，引用稳定；放进依赖会每次渲染重跑同步
    }, [setLanguage]);

    return null;
  }

  // gateway 由应用在模块级创建（引用稳定），这里给一个免传参的薄封装，
  // 让切换器只写 persistLocale(value)。工厂内不能调 useCallback——它不是 hook。
  const saveLocale = (language: Language): Promise<void> => persistLocale(gateway, language);

  return { LocalePreferenceSync, persistLocale: saveLocale };
}

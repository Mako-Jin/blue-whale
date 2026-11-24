// 登录后的语言偏好同步：服务端 ui.locale 优先，首次登录把本地显式选择上提一次。
//
// 只在已登录的 AdminLayout 挂载，登录页仍按 localStorage 快速渲染；两端不一致时
// 由服务端值纠正，保证换设备、换浏览器后看到的是账号偏好，通知/异步文案也能按
// 同一份 user.locale 渲染。

import { useEffect, useRef } from 'react';

import { useI18n } from './index';
import {
  hasExplicitLocalLocale,
  loadRemoteLocale,
  persistLocale,
} from './localePreference';

/**
 * 校对并回填服务端语言偏好。
 *
 * @returns 无渲染内容
 */
export function LocalePreferenceSync(): null {
  const { language, setLanguage } = useI18n();
  const initial = useRef(language);
  const latest = useRef(language);
  latest.current = language;

  useEffect(() => {
    let cancelled = false;
    // 用户在请求返回前已手动切换时，不再用服务端旧值覆盖
    const untouched = () => latest.current === initial.current;
    void loadRemoteLocale()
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
          void persistLocale(initial.current);
        }
      })
      .catch(() => {
        // 读取失败保持本地语言，不打扰用户
      });
    return () => {
      cancelled = true;
    };
  }, [setLanguage]);

  return null;
}

// @vitest-environment jsdom

// 英文态零中文的回归测试。
//
// 只断言「词典里有 en-US 段」是不够的：键在、值还是中文、或者某个键英文漏了回落中文，
// 界面上照样露中文，而所有构建与单测都还是绿的。所以这里做两件事：
//   1) 直接扫整份英文词典（含模板词条的占位符文本）；
//   2) 走真实的 I18nProvider 渲染组件，从 DOM 文本里再扫一遍——防止某天有人把词典
//      接进来、却在组件里又写死了中文。

import { render } from '@testing-library/react';
import { saveLanguage } from '@bluewhale/whale-common-i18n';
import { beforeEach, describe, expect, it } from 'vitest';
import { dictionary, type MessageKey } from './messages';
import { I18nProvider, useI18n } from '../i18n';

/** 中日韩统一表意文字：英文界面里出现任何一个都算没译 */
const CJK = /[\u4e00-\u9fff]/;

const KEYS = Object.keys(dictionary['zh-CN']) as MessageKey[];

/** 探针：把当前语言的每条词条渲染成文本，供 DOM 侧断言 */
function Probe() {
  const { language, t } = useI18n();
  return (
    <ul data-testid="probe" data-language={language}>
      {KEYS.map((key) => (
        <li key={key} data-key={key}>
          {t(key)}
        </li>
      ))}
    </ul>
  );
}

describe('鲸眼 BI 英文态', () => {
  beforeEach(() => {
    // 语言偏好走共享包的持久化（键名与广播都由它统一，测试不自己拼 storage 键）
    saveLanguage('en-US');
  });

  it('英文词典不含中文，且与中文键一一对应', () => {
    const en = dictionary['en-US'];
    const zh = dictionary['zh-CN'];
    expect(Object.keys(en).sort()).toEqual(Object.keys(zh).sort());
    for (const key of KEYS) {
      expect(CJK.test(en[key]), `${key} -> ${en[key]}`).toBe(false);
    }
  });

  it('英文界面渲染出的文案不含中文', () => {
    const { getByTestId } = render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );
    const probe = getByTestId('probe');
    expect(probe.getAttribute('data-language')).toBe('en-US');
    const items = Array.from(probe.querySelectorAll('li'));
    expect(items).toHaveLength(KEYS.length);
    const leaked = items
      .filter((item) => CJK.test(item.textContent ?? ''))
      .map((item) => item.getAttribute('data-key'));
    expect(leaked).toEqual([]);
  });
});

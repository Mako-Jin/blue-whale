// 标签页标题的两套口径：独立运行跟随语言，嵌入基座必须放手。
//
// 这段逻辑靠人眼查不出来——嵌进基座时标题错了，但界面完全正常，只有在两个
// 应用之间来回切才看得到。所以用单测把两边都钉住。

import { afterEach, describe, expect, it } from 'vitest';

import { bindDocumentTitle } from './documentTitle';
import { saveLanguage } from './language';

const HOST_FLAG = '__POWERED_BY_QIANKUN__';

/**
 * 订阅是全局事件监听，不清理就会串到下一个用例：
 * 上一个用例绑的标题回调会在本用例 saveLanguage 时触发，把标题改成上一种语言。
 */
const unbinds: (() => void)[] = [];

function bind(getTitle: () => string) {
  const unbind = bindDocumentTitle(getTitle);
  unbinds.push(unbind);
  return unbind;
}

function setHosted(hosted: boolean) {
  const host = window as unknown as Record<string, unknown>;
  if (hosted) {
    host[HOST_FLAG] = true;
  } else {
    delete host[HOST_FLAG];
  }
}

afterEach(() => {
  unbinds.splice(0).forEach((unbind) => unbind());
  setHosted(false);
  document.title = '';
  window.localStorage.clear();
});

describe('bindDocumentTitle', () => {
  it('独立运行：挂上就设标题', () => {
    setHosted(false);
    bind(() => 'Mail');
    expect(document.title).toBe('Mail');
  });

  it('独立运行：语言切换后标题跟着变', () => {
    setHosted(false);
    window.localStorage.setItem('whale-admin-lang', 'zh-CN');
    bind(() => (window.localStorage.getItem('whale-admin-lang') === 'en-US' ? 'Mail' : '邮箱'));
    expect(document.title).toBe('邮箱');

    saveLanguage('en-US');
    expect(document.title).toBe('Mail');
  });

  it('嵌入基座：一个字都不动（否则会改掉基座与别的子应用标题）', () => {
    setHosted(true);
    document.title = '平台后台';
    bind(() => '邮箱');
    expect(document.title).toBe('平台后台');

    saveLanguage('en-US');
    expect(document.title).toBe('平台后台');
  });

  it('解绑后不再跟随', () => {
    setHosted(false);
    const unbind = bindDocumentTitle(() =>
      window.localStorage.getItem('whale-admin-lang') === 'en-US' ? 'Mail' : '邮箱',
    );
    expect(document.title).toBe('邮箱');

    unbind();
    saveLanguage('en-US');
    expect(document.title).toBe('邮箱');
  });
});

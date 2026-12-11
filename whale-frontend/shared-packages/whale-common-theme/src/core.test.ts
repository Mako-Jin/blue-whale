import { describe, expect, it } from 'vitest';

import { themeCore } from './core';

describe('themeCore 与主题偏好模式', () => {
  it('用户未手动选过明暗时，选中深空指挥舱自动切到暗色', () => {
    themeCore.init();
    themeCore.setMode('light', false);
    themeCore.setTheme('ABYSS_CYBER');

    expect(themeCore.getThemeId()).toBe('ABYSS_CYBER');
    expect(themeCore.getMode()).toBe('dark');
  });

  it('用户手动选过明暗时，切换主题不覆盖用户选择', () => {
    themeCore.init();
    themeCore.setMode('light', true);
    themeCore.setTheme('ABYSS_CYBER');

    expect(themeCore.getMode()).toBe('light');
  });

  it('切回普通主题不强行改模式', () => {
    themeCore.init();
    themeCore.setMode('dark', true);
    themeCore.setTheme('LOTUS_POND_GREEN');

    expect(themeCore.getMode()).toBe('dark');
  });
});

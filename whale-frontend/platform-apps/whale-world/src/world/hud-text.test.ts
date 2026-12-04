import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UI_LANG_STORAGE_KEY } from '@bluewhale/whale-auth';
import { SEASONS, WEATHER, hudClockText, hudDateText, hudOnlineText } from './hud-text';

/** 语言偏好存在 localStorage（与 uiLang 共用键），node 环境里桩掉即可切语言 */
function stubLanguage(language: string) {
  const store = new Map<string, string>([[UI_LANG_STORAGE_KEY, language]]);
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  });
}

describe('hud-text', () => {
  beforeEach(() => {
    // 文案走 ct/ctf，先钉死语言，避免被其他用例的切换残留影响
    stubLanguage('zh-CN');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('时辰文字：正午落午时，分钟补零', () => {
    expect(hudClockText(0.5)).toBe('午时 · 12:00');
    // 0.3 × 24 有浮点余数（7.1999…），分钟取整到 11：补零后是两位数
    expect(hudClockText(0.3)).toBe('辰时 · 07:11');
  });

  it('子时跨日：23 点后仍算子时，而不是亥时', () => {
    // 23:30 → (23+1)%24 = 0 → 下标 0 = 子
    expect(hudClockText(23.5 / 24)).toBe('子时 · 23:30');
    // 00:10 也是子时
    expect(hudClockText(10 / 60 / 24)).toBe('子时 · 00:10');
    // 22:30 才是亥时
    expect(hudClockText(22.5 / 24)).toBe('亥时 · 22:30');
  });

  it('季候 · 天象：两项各自换值，顺序固定', () => {
    expect(hudDateText(2, 1)).toBe('秋 · 雨');
    expect(hudDateText(0, 0)).toBe('春 · 晴');
    expect(SEASONS).toHaveLength(4);
    expect(WEATHER).toHaveLength(4);
  });

  it('同屏人数：人数与 NPC 数入模板，模式决定联机字样', () => {
    expect(hudOnlineText(3, 6, 'ws')).toBe('同屏 3 人 · NPC 6 · 联机');
    expect(hudOnlineText(1, 6, 'local')).toBe('同屏 1 人 · NPC 6 · 单机模拟');
  });

  it('英文界面下三行文案都换词，时间串保持 24 小时制', () => {
    stubLanguage('en-US');
    expect(hudClockText(0.5)).toBe('Wu hour · 12:00');
    expect(hudDateText(2, 1)).toBe('Autumn · Rain');
    expect(hudOnlineText(3, 6, 'ws')).toBe('3 on screen · NPC 6 · Online');
  });
});

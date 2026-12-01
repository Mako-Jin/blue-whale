// 预警规则模板纯函数单测：回填值映射与模板元数据自洽性
import { describe, expect, it } from 'vitest';
import { ALERT_RULE_TEMPLATES, RULE_TYPE_LABEL, alertRuleTemplateValues } from './bi';
import type { MessageKey } from '../i18n/messages';

/** 测试用翻译函数：保留键名便于断言 */
const translate = (key: MessageKey): string => `T:${key}`;

describe('alertRuleTemplateValues', () => {
  it('命中模板时回填类型/周期/级别/阈值/建议', () => {
    expect(alertRuleTemplateValues('RECEIVABLE_OVERDUE', translate)).toEqual({
      ruleType: 'RECEIVABLE_OVERDUE',
      periodType: 'DAY',
      level: 'CRITICAL',
      thresholdValue: 30,
      suggestion: 'T:bi.template.RECEIVABLE_OVERDUE.suggestion',
    });
  });

  it('未知模板返回 undefined，不产生半截回填', () => {
    expect(alertRuleTemplateValues('UNKNOWN', translate)).toBeUndefined();
  });

  it('模板 key 唯一，且 ruleType 均有文案映射', () => {
    const keys = ALERT_RULE_TEMPLATES.map((template) => template.key);
    expect(new Set(keys).size).toBe(keys.length);
    ALERT_RULE_TEMPLATES.forEach((template) => {
      expect(RULE_TYPE_LABEL[template.ruleType]).toBeDefined();
      expect(template.suggestionKey.startsWith('bi.template.')).toBe(true);
    });
  });
});

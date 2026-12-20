// 实体 ID 解析回归：雪花 ID 超出 JS 安全整数，必须按字符串原样透传。
import { describe, expect, it } from 'vitest';
import { parseEntityId } from './video';
import { toCount } from '../utils/videoDisplay';

describe('parseEntityId', () => {
  it('保留超出安全整数的长 ID 原样不变', () => {
    const id = '2134253179261898754';
    expect(Number(id).toString()).not.toBe(id); // 确认用例确实覆盖精度丢失场景
    expect(parseEntityId(id)).toBe(id);
  });

  it('去除首尾空白', () => {
    expect(parseEntityId('  2134253179261898754  ')).toBe('2134253179261898754');
  });

  it.each(['', '   ', '0', '000', 'abc', '12a', '-1', '1.5', '99999999999999999999999999x'])(
    '非法 ID %j 返回 null',
    (raw) => {
      expect(parseEntityId(raw)).toBeNull();
    },
  );

  it('缺失参数返回 null', () => {
    expect(parseEntityId(undefined)).toBeNull();
    expect(parseEntityId(null)).toBeNull();
  });
});

describe('toCount', () => {
  it('字符串计数转为数值，避免相加变字符串拼接/NaN', () => {
    expect(toCount('1')).toBe(1);
    expect(toCount('1') - 1).toBe(0);
    expect(toCount('0') + 1).toBe(1);
  });

  it('数值与空值兜底', () => {
    expect(toCount(12)).toBe(12);
    expect(toCount(undefined)).toBe(0);
    expect(toCount(null)).toBe(0);
    expect(toCount('not-a-number')).toBe(0);
  });
});

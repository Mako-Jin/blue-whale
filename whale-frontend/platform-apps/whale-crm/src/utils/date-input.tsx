// 字符串型日期输入：内部使用 antd DatePicker，对外仍以字符串作为表单值。
//
// CRM 各表单直接把字符串提交给后端（yyyy-MM-dd / LocalDateTime），
// 若在每个页面里手写 Dayjs ↔ string 转换既啰嗦又容易漏改；
// 这里统一收口，页面只需像用 Input 一样使用。

import { DatePicker } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import type { CSSProperties } from 'react';

/** 字符串型日期输入属性 */
export interface StringDateInputProps {
  value?: string | null;
  onChange?: (value: string | undefined) => void;
  placeholder?: string;
  style?: CSSProperties;
  disabled?: boolean;
  allowClear?: boolean;
}

/**
 * 解析后端日期字符串为 Dayjs。
 *
 * @param value 日期字符串
 * @returns 解析结果，空值或非法值返回 null
 */
function toDayjs(value?: string | null): Dayjs | null {
  if (!value) {
    return null;
  }
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed : null;
}

/** 日期输入（对外值格式 yyyy-MM-dd） */
export function DateInput({ value, onChange, style, ...rest }: StringDateInputProps) {
  return (
    <DatePicker
      {...rest}
      value={toDayjs(value)}
      onChange={(date) => onChange?.(date ? date.format('YYYY-MM-DD') : undefined)}
      style={{ width: '100%', ...style }}
      allowClear={rest.allowClear ?? true}
    />
  );
}

/** 日期时间输入（对外值格式 yyyy-MM-ddTHH:mm:ss，后端 LocalDateTime 可直接解析） */
export function DateTimeInput({ value, onChange, style, ...rest }: StringDateInputProps) {
  return (
    <DatePicker
      showTime
      {...rest}
      value={toDayjs(value)}
      onChange={(date) => onChange?.(date ? date.format('YYYY-MM-DDTHH:mm:ss') : undefined)}
      style={{ width: '100%', ...style }}
      allowClear={rest.allowClear ?? true}
    />
  );
}

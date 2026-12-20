// 视频展示工具：时长 / 时间 / 状态标签 / 计数格式化
// 标签函数用 tt() 现读语言（本文件被多个页面复用，不能把译文冻在模块级常量）。

import { Tag, Tooltip } from 'antd';
import { detectLanguage } from '@bluewhale/whale-common-i18n';
import type { ContentType, ContentVisibility, CopyrightState, PublishState } from '../api/video';
import { tt } from '../i18n/t';

/** 时长格式化为 mm:ss（超过 1 小时为 hh:mm:ss） */
export function formatDuration(durationMs?: number): string {
  if (!durationMs || durationMs <= 0) {
    return '-';
  }
  const totalSeconds = Math.floor(durationMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

/** 时间格式化为 yyyy-MM-dd HH:mm（本地时区）；空值返回 - */
export function formatDateTime(value?: string): string {
  if (!value) {
    return '-';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  const pad = (item: number) => String(item).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(
    date.getMinutes(),
  )}`;
}

/** 计数归一：后端 Long 计数以字符串返回，参与加减前必须转成数值，避免字符串拼接/NaN */
export function toCount(value?: number | string | null): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

/** 计数格式化：超过 1 万显示为 x.x 万 */
export function formatCount(value?: number): string {
  if (!value || value <= 0) {
    return '0';
  }
  if (value >= 10000 && detectLanguage() === 'zh-CN') {
    return `${(value / 10000).toFixed(1)}\u4e07`;
  }
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}K`;
  }
  return String(value);
}

/** 内容类型文案 */
export function contentTypeLabel(contentType?: ContentType): string {
  if (contentType === 'SHORT_VIDEO') {
    return tt('enum.shortVideo');
  }
  if (contentType === 'VIDEO') {
    return tt('enum.video');
  }
  if (contentType === 'MOVIE') {
    return tt('enum.movie');
  }
  return '-';
}

/** 发布状态标签 */
export function renderPublishState(state?: PublishState) {
  if (state === 'PUBLISHED') {
    return <Tag color="green">{tt('enum.published')}</Tag>;
  }
  if (state === 'PENDING_REVIEW') {
    return <Tag color="gold">{tt('enum.pendingReview')}</Tag>;
  }
  if (state === 'OFFLINE') {
    return <Tag>{tt('enum.offline')}</Tag>;
  }
  return <Tag color="blue">{tt('enum.draft')}</Tag>;
}

/** 可见性标签 */
export function renderVisibility(visibility?: ContentVisibility) {
  return visibility === 'PRIVATE' ? (
    <Tag>{tt('enum.private')}</Tag>
  ) : (
    <Tag color="cyan">{tt('enum.public')}</Tag>
  );
}

/** 版权状态标签（下架原因通过 Tooltip 展示） */
export function renderCopyrightState(state?: CopyrightState, reason?: string) {
  if (state === 'TAKEDOWN') {
    const tag = <Tag color="red">{tt('enum.copyrightTakedown')}</Tag>;
    return reason ? <Tooltip title={tt('common.takedownReason', { reason })}>{tag}</Tooltip> : tag;
  }
  return <Tag color="green">{tt('enum.copyrightValid')}</Tag>;
}

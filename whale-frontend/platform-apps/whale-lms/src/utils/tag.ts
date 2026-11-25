// 状态标签的统一口径：模块级常量只存「颜色 + 词条键」，渲染时现翻。
//
// 直接把中文写进模块级 map 是这类页面最常见的返工点——map 在模块求值时定型，
// 切语言后表里还是首屏那一套文案，而且每一页都各抄一份。

import type { MessageKey } from '../i18n/messages';

/** 状态展示元数据 */
export interface TagMeta {
  color: string;
  labelKey: MessageKey;
}

/** 发布态（课程 / 培训班 / 试卷 / 考试共用） */
export const PUBLISH_STATUS: Record<string, TagMeta> = {
  DRAFT: { color: 'default', labelKey: 'enum.draft' },
  PUBLISHED: { color: 'green', labelKey: 'enum.published' },
  ARCHIVED: { color: 'orange', labelKey: 'enum.archived' },
};

/**
 * 解析状态标签。
 *
 * @param meta 状态元数据表
 * @param value 后端返回的状态码
 * @param t 翻译函数
 * @returns 颜色与已翻译文案；未登记的取值回落原值，避免后端新增枚举就显示空白
 */
export function tagOf(
  meta: Record<string, TagMeta>,
  value: string,
  t: (key: MessageKey) => string,
): { color: string; label: string } {
  const hit = meta[value];
  return { color: hit?.color ?? 'default', label: hit ? t(hit.labelKey) : value };
}

/** 题型 → 词条键：作答页与判分页共用，避免同一套题型名抄两遍 */
export const QUESTION_TYPE_LABEL_KEYS: Record<string, MessageKey> = {
  SINGLE: 'enum.questionSingle',
  MULTIPLE: 'enum.questionMultiple',
  JUDGE: 'enum.questionJudge',
  SHORT_ANSWER: 'enum.questionShortAnswer',
};

/**
 * 翻译题型。
 *
 * @param value 后端返回的题型码
 * @param t 翻译函数
 * @returns 已翻译题型；未登记的取值回落原值
 */
export function questionTypeLabel(value: string, t: (key: MessageKey) => string): string {
  const key = QUESTION_TYPE_LABEL_KEYS[value];
  return key ? t(key) : value;
}

/** 业务来源 → 词条键：证书三页与学分两页共用同一套来源名 */
export const BUSINESS_SOURCE_LABEL_KEYS: Record<string, MessageKey> = {
  MANUAL: 'enum.manual',
  COURSE: 'enum.sceneCourse',
  EXAM: 'enum.sceneExam',
  TRAINING: 'enum.sceneTraining',
};

/**
 * 翻译业务来源。
 *
 * @param value 后端返回的来源码
 * @param t 翻译函数
 * @returns 已翻译来源；未登记的取值回落原值
 */
export function businessSourceLabel(value: string, t: (key: MessageKey) => string): string {
  const key = BUSINESS_SOURCE_LABEL_KEYS[value];
  return key ? t(key) : value;
}

/** 培训班形式（线上 / 面授 / 混合）：列表页与详情页共用 */
export const TRAINING_MODE_TAG: Record<string, TagMeta> = {
  ONLINE: { color: 'blue', labelKey: 'training.modeOnline' },
  OFFLINE: { color: 'geekblue', labelKey: 'training.modeOffline' },
  BLENDED: { color: 'purple', labelKey: 'training.modeBlended' },
};

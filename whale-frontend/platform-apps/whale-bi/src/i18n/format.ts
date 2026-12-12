// 带条件分支的复合文案：分支留在代码里，文案本身仍走词条。
//
// 直接写成 `costMs ? t(a) : t(b)` 塞进调用点会让同一段判断散落三处，
// 所以这里收成函数；`t` 由调用方注入（组件用 useI18n，非组件用 tt）。

import type { Translate } from './messages';

/**
 * 数据源「测试连接」结果文案。
 *
 * @param t 翻译函数
 * @param costMs 后端返回的耗时（毫秒），为空表示没测出耗时
 * @returns 「连接成功」或「连接成功（耗时）」
 */
export function testOkLabel(t: Translate, costMs?: number | null): string {
  return costMs === null || costMs === undefined
    ? t('datasource.testOk')
    : t('datasource.testOkMs', { cost: costMs });
}

/**
 * 图表预览的取数结果文案。
 *
 * @param t 翻译函数
 * @param costMs 取数耗时（毫秒），为空表示没测出耗时
 * @returns 「取数完成」或「取数完成（耗时）」
 */
export function previewMetaLabel(t: Translate, costMs?: number | null): string {
  return costMs === null || costMs === undefined
    ? t('chart.previewMeta')
    : t('chart.previewMetaMs', { cost: costMs });
}

/**
 * 抽取任务对账结果文案。
 *
 * @param t 翻译函数
 * @param matched 源库与宽表是否一致
 * @param message 后端给出的偏差说明
 * @returns 「对账一致」或「对账存在偏差：说明」
 */
export function checkResultLabel(t: Translate, matched: boolean, message: string): string {
  return matched ? t('extract.checked') : t('extract.checkedMismatch', { message });
}

// 鲸眼 BI 词条：主题（26 条）。
// 键以模块名为命名空间；带 {占位符} 的是模板词条，参数由调用方在渲染期传入。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const themeMessages = defineMessages(
  {
    'theme.title': '主题管理',
    'theme.intro':
      '主题只承载 token（背景、主色、色板、字号），不承载 CSS/HTML；默认主题唯一且不可停用或删除。',
    'theme.create': '新建主题',
    'theme.edit': '编辑主题',
    'theme.searchPlaceholder': '按编码/名称搜索',
    'theme.columnCode': '主题编码',
    'theme.columnName': '主题名称',
    'theme.columnDefault': '默认',
    'theme.columnStatus': '状态',
    'theme.defaultTag': '默认',
    'theme.statusEnabled': '启用',
    'theme.statusDisabled': '停用',
    'theme.saved': '主题已保存',
    'theme.deleted': '主题已删除',
    'theme.loadFailed': '主题加载失败',
    'theme.formCode': '主题编码',
    'theme.formName': '主题名称',
    'theme.formTokens': '主题 token',
    'theme.formTokensHint':
      'JSON 对象，例如 {"--bi-bg":"#0b1220","--bi-primary":"#2f80ed"}；未知 key 由前端忽略。',
    'theme.formDefault': '设为默认主题',
    'theme.formStatus': '启用',
    'theme.formDescription': '说明',
    'theme.tokensInvalid': '主题 token 必须是合法 JSON 对象',
    'theme.deleteConfirm': '确认删除主题「{name}」？被大屏引用时会被拒绝。',
    'theme.columnPalette': '色板',
    'theme.namePlaceholder': '深色蓝',
  },
  {
    'theme.title': 'Themes',
    'theme.intro':
      'A theme only carries tokens (background, primary color, palette, font size), never CSS/HTML; the default theme is unique and cannot be disabled or deleted.',
    'theme.create': 'New theme',
    'theme.edit': 'Edit theme',
    'theme.searchPlaceholder': 'Search by code/name',
    'theme.columnCode': 'Theme code',
    'theme.columnName': 'Theme name',
    'theme.columnDefault': 'Default',
    'theme.columnStatus': 'Status',
    'theme.defaultTag': 'Default',
    'theme.statusEnabled': 'Enabled',
    'theme.statusDisabled': 'Disabled',
    'theme.saved': 'Theme saved',
    'theme.deleted': 'Theme deleted',
    'theme.loadFailed': 'Failed to load themes',
    'theme.formCode': 'Theme code',
    'theme.formName': 'Theme name',
    'theme.formTokens': 'Theme tokens',
    'theme.formTokensHint':
      'JSON object, e.g. {"--bi-bg":"#0b1220","--bi-primary":"#2f80ed"}; unknown keys are ignored by the frontend.',
    'theme.formDefault': 'Set as default theme',
    'theme.formStatus': 'Enabled',
    'theme.formDescription': 'Description',
    'theme.tokensInvalid': 'Theme tokens must be a valid JSON object',
    'theme.deleteConfirm':
      'Delete theme "{name}"? Deletion is refused while dashboards reference it.',
    'theme.columnPalette': 'Palette',
    'theme.namePlaceholder': 'Dark blue',
  },
);

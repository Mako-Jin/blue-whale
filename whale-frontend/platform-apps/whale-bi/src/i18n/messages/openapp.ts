// 鲸眼 BI 词条：开放应用（28 条）。
// 键以模块名为命名空间；带 {占位符} 的是模板词条，参数由调用方在渲染期传入。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const openappMessages = defineMessages(
  {
    'openapp.title': '开放应用',
    'openapp.intro':
      'AppKey 绑定当前租户；请求签名 = HMAC-SHA256(secret, appKey|ts|nonce|sha256(body))。',
    'openapp.create': '新建应用',
    'openapp.edit': '编辑应用',
    'openapp.searchPlaceholder': '按 AppKey/名称搜索',
    'openapp.columnAppKey': 'AppKey',
    'openapp.columnScope': '最大范围',
    'openapp.columnDatasets': '数据集白名单',
    'openapp.columnRate': '限流（次/分）',
    'openapp.columnStatus': '状态',
    'openapp.rotate': '轮换密钥',
    'openapp.saved': '开放应用已保存',
    'openapp.deleted': '开放应用已删除',
    'openapp.rotated': '密钥已轮换',
    'openapp.loadFailed': '开放应用加载失败',
    'openapp.formName': '应用名称',
    'openapp.formScope': '最大数据范围',
    'openapp.formDatasets': '数据集白名单',
    'openapp.formDatasetsPlaceholder': '选择允许开放 API 访问的数据集',
    'openapp.formDatasetsHint': '留空表示不限制；只收窄开放 API 能查的数据集，不影响后台使用',
    'openapp.formRate': '限流（次/分钟）',
    'openapp.formDescription': '说明',
    'openapp.secretTitle': '应用密钥（仅显示一次）',
    'openapp.secretHint': 'AppSecret 只显示这一次，请立即保存；丢失只能轮换。',
    'openapp.secretAppKey': 'AppKey',
    'openapp.secretSecret': 'AppSecret',
    'openapp.rotateConfirm': '确认轮换「{name}」的 AppSecret？旧密钥立即失效。',
    'openapp.deleteConfirm': '确认删除开放应用「{name}」？删除后其 AppKey 立即失效。',
  },
  {
    'openapp.title': 'Open apps',
    'openapp.intro':
      'AppKey binds to the current tenant; request signature = HMAC-SHA256(secret, appKey|ts|nonce|sha256(body)).',
    'openapp.create': 'New app',
    'openapp.edit': 'Edit app',
    'openapp.searchPlaceholder': 'Search by AppKey/name',
    'openapp.columnAppKey': 'AppKey',
    'openapp.columnScope': 'Max scope',
    'openapp.columnDatasets': 'Dataset whitelist',
    'openapp.columnRate': 'Rate limit (req/min)',
    'openapp.columnStatus': 'Status',
    'openapp.rotate': 'Rotate secret',
    'openapp.saved': 'Open app saved',
    'openapp.deleted': 'Open app deleted',
    'openapp.rotated': 'Secret rotated',
    'openapp.loadFailed': 'Failed to load open apps',
    'openapp.formName': 'App name',
    'openapp.formScope': 'Max data scope',
    'openapp.formDatasets': 'Dataset whitelist',
    'openapp.formDatasetsPlaceholder': 'Select datasets allowed for the open API',
    'openapp.formDatasetsHint':
      'Blank means unrestricted; only narrows what the open API can query, does not affect the console',
    'openapp.formRate': 'Rate limit (req/min)',
    'openapp.formDescription': 'Description',
    'openapp.secretTitle': 'App secret (shown only once)',
    'openapp.secretHint':
      'AppSecret is shown only this once, save it now; if lost, you can only rotate.',
    'openapp.secretAppKey': 'AppKey',
    'openapp.secretSecret': 'AppSecret',
    'openapp.rotateConfirm':
      'Rotate the AppSecret of "{name}"? The old secret stops working immediately.',
    'openapp.deleteConfirm': 'Delete open app "{name}"? Its AppKey stops working immediately.',
  },
);

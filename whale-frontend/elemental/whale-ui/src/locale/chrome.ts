/**
 * 共享组件自带文案的语言出口。
 *
 * <p>这一层文案（查询 / 重置 / 共 N 条 / 操作 / 重新加载 …）不是业务文案，而是组件骨架
 * 自带的：调用方即使把页面全部接进了词典，只要组件库写死中文，英文界面上依旧会露出
 * 「查询」「共 12 条」。所以词表必须跟着组件走，而不是要求每个调用方再传一遍。</p>
 *
 * <p>语言来源与基座、后台、蓝鲸城同源：读 {@code whale-admin-lang}（不读
 * {@code navigator.language}，那样中文用户在有英文浏览器的机器上会被强行英文化）。
 * 调用点都在渲染或事件里，切换语言时上层重渲染即可拿到新文案。</p>
 */

import { detectUiLang } from '@bluewhale/whale-auth';

/** 中文为键集合基线；英文必须逐键覆盖（漏一个就是编译错误） */
const ZH = {
  // ---- 通用动作 ----
  'common.ok': '确定',
  'common.download': '下载',
  'common.delete': '删除',
  'common.reload': '重新加载',
  // 并列短句之间的分隔：中文用全角逗号，英文用半角逗号加空格
  'common.listSep': '，',
  // ---- 搜索区 ----
  'search.submit': '查询',
  'search.reset': '重置',
  // ---- 表格 ----
  'table.total': '共 {count} 条',
  // ---- 附件控件 ----
  'attachment.upload': '上传文件',
  'attachment.none': '暂无附件',
  'attachment.fileId': '文件 #{id}',
  'attachment.limit': '最多 {limit} 个',
  'attachment.tooMany': '最多允许上传 {limit} 个文件',
  'attachment.accept': '支持类型：{accept}',
  'attachment.uploadFailed': '上传失败',
  'attachment.downloadFailed': '下载失败',
  'attachment.uploadFailedHttp': '上传失败（HTTP {status}）',
  'attachment.downloadFailedHttp': '下载失败（HTTP {status}）',
  // ---- 子表控件 ----
  'subtable.action': '操作',
  'subtable.addRow': '新增行',
  'subtable.none': '暂无明细',
  'subtable.noFields': '子表未配置子字段，请在设计器属性面板中添加',
  'subtable.minRows': '至少 {min} 行',
  'subtable.maxRows': '最多 {max} 行',
  // ---- 表单校验 ----
  'validate.fill': '请填写{label}',
  'validate.input': '请输入{label}',
  // ---- 错误边界 ----
  'error.title': '页面出现异常',
  'error.hint': '渲染过程中发生未知错误，请重试',
} as const;

/** 文案键 */
export type ChromeKey = keyof typeof ZH;

/** 英文：键集合由中文基线约束 */
const EN: Record<ChromeKey, string> = {
  'common.ok': 'OK',
  'common.download': 'Download',
  'common.delete': 'Delete',
  'common.reload': 'Reload',
  'common.listSep': ', ',
  'search.submit': 'Search',
  'search.reset': 'Reset',
  'table.total': '{count} items',
  'attachment.upload': 'Upload',
  'attachment.none': 'No attachments',
  'attachment.fileId': 'File #{id}',
  'attachment.limit': 'Up to {limit}',
  'attachment.tooMany': 'Up to {limit} files allowed',
  'attachment.accept': 'Accepted: {accept}',
  'attachment.uploadFailed': 'Upload failed',
  'attachment.downloadFailed': 'Download failed',
  'attachment.uploadFailedHttp': 'Upload failed (HTTP {status})',
  'attachment.downloadFailedHttp': 'Download failed (HTTP {status})',
  'subtable.action': 'Actions',
  'subtable.addRow': 'Add row',
  'subtable.none': 'No line items',
  'subtable.noFields': 'No sub-fields configured — add them in the designer property panel',
  'subtable.minRows': 'At least {min} rows',
  'subtable.maxRows': 'At most {max} rows',
  'validate.fill': 'Please fill in {label}',
  'validate.input': 'Please enter {label}',
  'error.title': 'Something went wrong',
  'error.hint': 'An unexpected error occurred while rendering. Please try again.',
};

const TEXT: Record<'zh-CN' | 'en-US', Record<ChromeKey, string>> = { 'zh-CN': ZH, 'en-US': EN };

/**
 * 取组件自带文案。
 *
 * @param key 文案键
 * @param vars 占位符参数（`{name}` 形式）
 * @returns 当前语言下的文案；键缺失时回落中文基线
 */
export function chromeText(key: ChromeKey, vars?: Record<string, string | number>): string {
  const lang = detectUiLang() === 'en-US' ? 'en-US' : 'zh-CN';
  const template = TEXT[lang][key] ?? ZH[key] ?? key;
  if (!vars) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (matched, name: string) =>
    vars[name] === undefined ? matched : String(vars[name]),
  );
}

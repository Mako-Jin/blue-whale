// BI 子应用请求层：基于 @bluewhale/http，token 从基座读取
//
// 后端统一返回 `Result` 信封：{ code, message, data }，code === 0 表示成功，
// 由共享客户端解包成 data。所有请求走相对路径（如 `/bi/v1/meta`），由基座 /
// Nginx 经网关 8080 代理；网关不剥离 `/bi` 一级前缀（REQ-ARCH-003），
// 路径写错不会编译报错，只在点开页面时 404 —— 前后端路径必须逐字对齐。

import { createHttpClient, type HttpOptions } from '@bluewhale/http';
import { detectLanguage } from '@bluewhale/whale-common-i18n';
import { tt } from '../i18n/t';

/** 基座注入的登录态读取器（qiankun props；独立运行时为 null） */
let hostGetToken: (() => string | null) | null = null;

/** 在 qiankun mount 前保存基座注入的登录态读取器（unmount 后清空） */
export function setPlatformHostProps(props?: { getToken?: () => string | null } | null): void {
  hostGetToken = props?.getToken ?? null;
}

/** 读取当前登录 token（未登录时为 null） */
export function getToken(): string | null {
  return hostGetToken?.() ?? null;
}

const client = createHttpClient({
  getToken,
  // 界面语言随请求带给后端：否则界面是英文、后端异常仍是中文
  getLocale: detectLanguage,
});

/** 本子应用请求参数：body 允许直接传对象（共享客户端统一 JSON 序列化并补 Content-Type） */
export interface BiRequestInit {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  headers?: HeadersInit;
  signal?: AbortSignal;
}

/** 发起请求并解包 Result 信封：HTTP 异常或业务码非 0 时抛错。 */
export async function request<T>(url: string, init?: BiRequestInit): Promise<T> {
  const { method = 'GET', body, headers, signal } = init ?? {};
  return client.http<T>(url, {
    method: method as HttpOptions['method'],
    body,
    headers,
    signal: signal ?? undefined,
  });
}

/** 把未知异常转成可展示文案（业务错误用后端 message，其余给统一兜底） */
export function errorText(err: unknown): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return tt('shell.unknownError');
}

/**
 * 下载原始字节流（导出接口）。
 *
 * <p>导出接口返回的是附件而不是 Result 信封，必须走共享客户端的 downloadBlob：
 * 它同样带 Authorization 并在 401 时静默续期重放，便于直接复用。</p>
 */
export function download(url: string): Promise<{ blob: Blob; filename: string | null }> {
  return client.downloadBlob(url);
}

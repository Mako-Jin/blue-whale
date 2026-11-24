// 商城子应用请求层：基于 @bluewhale/http，token 从基座通过 qiankun props 注入
//
// 后端统一返回 `Result` 信封：{ code, message, data }，code === 0 表示成功。
// 所有请求走相对路径（如 `/mall/v1/product/page`），由基座 / Nginx 经网关 8080 代理；
// 网关对 /mall/** 不剥离一级前缀（与 whale-party / whale-crm 一致）。

import { createHttpClient, type DownloadResult, type HttpOptions } from '@bluewhale/http';
import { detectLanguage } from '@bluewhale/whale-common-i18n';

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

const client = createHttpClient({ getToken, getLocale: detectLanguage });

/** 请求参数（body 允许对象 / 字符串 / FormData，统一由 @bluewhale/http 序列化） */
interface RequestOptions {
  method?: HttpOptions['method'];
  body?: unknown;
  query?: Record<string, unknown>;
  headers?: HeadersInit;
  signal?: AbortSignal;
}

/** 发起请求并解包 Result 信封：成功返回 data，HTTP 异常或业务码非 0 时抛错。 */
export async function request<T>(url: string, init?: RequestOptions): Promise<T> {
  const { method = 'GET', body, query, headers, signal } = init ?? {};
  return client.http<T>(url, {
    method,
    body,
    query,
    headers,
    signal: signal ?? undefined,
  });
}

/** 常用方法快捷封装（GET/PUT/DELETE 支持查询参数，空值自动忽略） */
export const http = {
  get: <T>(url: string, query?: Record<string, unknown>) => client.get<T>(url, query),
  post: <T>(url: string, body?: unknown, query?: Record<string, unknown>) =>
    request<T>(url, { method: 'POST', body, query }),
  /** 带请求头的 POST（下单需要 Idempotency-Key） */
  postWithHeaders: <T>(url: string, body: unknown, headers: HeadersInit) =>
    request<T>(url, { method: 'POST', body, headers }),
  put: <T>(url: string, body?: unknown, query?: Record<string, unknown>) =>
    request<T>(url, { method: 'PUT', body, query }),
  del: <T>(url: string, query?: Record<string, unknown>) =>
    request<T>(url, { method: 'DELETE', query }),
  /** multipart 文件上传（如售后凭证图片，走 whale-file /file/upload） */
  upload: <T>(url: string, body: FormData) => request<T>(url, { method: 'POST', body }),
};

/** 下载原始字节流（导出），返回 blob 与 Content-Disposition 文件名 */
export function download(url: string, query?: Record<string, unknown>): Promise<DownloadResult> {
  return client.downloadBlob(url, query);
}

export type { DownloadResult, PageResult, Result } from '@bluewhale/http';

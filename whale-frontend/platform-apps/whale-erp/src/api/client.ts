// 极简请求层：基于 @bluewhale/http，供后续接入后端接口（无鉴权）
//
// 后端统一返回 `Result` 信封：{ code, message, data }，
//   code === 0 表示成功，其余为业务错误码；解包后直接返回 data。
// 前端统一使用相对路径请求（如 `/erp/v1/item/list`），
//   由 dev server / 生产 Nginx 经网关 8080 代理到对应后端服务。

import { createHttpClient, type HttpOptions } from '@bluewhale/http';
import { detectLanguage } from '@bluewhale/whale-common-i18n';

const client = createHttpClient({
  // 界面语言随请求带给后端：否则界面是英文、后端异常仍是中文
  getLocale: detectLanguage,
});

/** 发起请求并解包 Result 信封：成功返回 data，HTTP 异常或业务码非 0 时抛错。 */
export async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const { method = 'GET', body, signal } = init ?? {};
  return client.http<T>(url, {
    method: method as HttpOptions['method'],
    body,
    signal: signal ?? undefined,
  });
}

/** 常用方法快捷封装 */
export const http = {
  get: <T>(url: string) => request<T>(url),
  post: <T>(url: string, body?: unknown) =>
    request<T>(url, { method: 'POST', body: JSON.stringify(body) }),
  put: <T>(url: string, body?: unknown) =>
    request<T>(url, { method: 'PUT', body: JSON.stringify(body) }),
  del: <T>(url: string) => request<T>(url, { method: 'DELETE' }),
};

/** 下载原始字节流（导出附件），返回 blob 与 Content-Disposition 文件名 */
export function download(
  url: string,
  query?: Record<string, unknown>,
): Promise<{ blob: Blob; filename: string }> {
  return client.downloadBlob(url, query);
}

export type { Result } from '@bluewhale/http';

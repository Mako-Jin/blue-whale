// 城内唯一的只读请求出口。
//
// 为什么要有这一层：语言头、超时、401/403 分类、信封拆包、凭证口径这五件事，
// 原来在 overview / screenpage / orrery / mapground / metrics 各写了一遍——
// 结果就是接语言头时漏了四处，屏风上的数字成了英文、观星台和舆图司还是中文，
// 而且**不报错**。把口径收到一个函数里，新增请求天然继承，不靠人记。
//
// 约定：只做 GET（含查询串）。POST/SSE（智囊院的对话流）与换票接口不走这里——
// 前者是流式响应、后者是刻意与会话层隔离的裸请求，都不属于"展示文案"链路。

import { languageHeaders } from './uiLang';

/** 失败分类：调用方据此决定展示哪种空态，而不是去猜 HTTP 状态码 */
export type WorldFailure =
  /** 没登录 */
  | 'no-token'
  /** 401/403：无凭据或已失效 */
  | 'denied'
  /** 超过 timeoutMillis */
  | 'timeout'
  /** 断网 / DNS / 跨域等 */
  | 'network'
  /** 其它非 2xx */
  | 'http'
  /** 返回的不是 JSON（多半是代理没配到网关） */
  | 'not-json'
  /** HTTP 200 但信封里 code !== 0 */
  | 'business';

export interface WorldApiResult {
  ok: boolean;
  /** HTTP 状态码；未发出请求（无 token）时为 0 */
  status: number;
  /** 拆掉 `{code,message,data}` 信封后的业务数据 */
  data: unknown;
  failure: WorldFailure | null;
  /** 可直接展示的失败原因；成功时为空串 */
  message: string;
}

export interface WorldApiOptions {
  /** access token；缺省视为未登录，不发请求 */
  token: string | null;
  timeoutMillis?: number;
  /** 查询参数：值缺省或为 null 的项会被跳过 */
  query?: Record<string, string | number | null | undefined>;
}

/** 默认超时：与屏风页、概览同一口径 */
const DEFAULT_TIMEOUT = 6_000;

/**
 * 拼查询串；空值跳过（`?keyword=` 与不传 keyword 在多数后端不等价）。
 *
 * @param query 查询参数
 * @returns 以 `?` 开头的查询串，无参数时为空串
 */
function buildQuery(query?: Record<string, string | number | null | undefined>): string {
  if (!query) {
    return '';
  }
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === undefined || value === '') {
      continue;
    }
    params.append(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

/**
 * 发一次带鉴权与语言头的 GET，并把各种失败折成统一结果。
 *
 * @param path 接口路径（可自带查询串，会与 options.query 合并）
 * @param options token、超时、查询参数
 * @returns 统一结果对象；不抛异常
 */
export async function worldGet(path: string, options: WorldApiOptions): Promise<WorldApiResult> {
  if (!options.token) {
    return { ok: false, status: 0, data: null, failure: 'no-token', message: '未登录' };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(
    () => controller.abort(),
    options.timeoutMillis ?? DEFAULT_TIMEOUT,
  );

  try {
    const response = await fetch(`${path}${buildQuery(options.query)}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${options.token}`,
        Accept: 'application/json',
        // 服务端按请求语言本地化出口文案；缓存里始终是中文
        ...languageHeaders(),
      },
      // 不种 cookie：这些是只读统计，带凭证只会让 401 的成因更难判断
      credentials: 'omit',
      signal: controller.signal,
    });

    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        status: response.status,
        data: null,
        failure: 'denied',
        message: response.status === 401 ? '登录已失效' : '无此殿凭据',
      };
    }
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        data: null,
        failure: 'http',
        message: `HTTP ${response.status}`,
      };
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('json')) {
      return {
        ok: false,
        status: response.status,
        data: null,
        failure: 'not-json',
        message: '非 JSON 响应（多半是代理未配）',
      };
    }

    const payload: unknown = await response.json();
    const wrapped = Boolean(
      payload && typeof payload === 'object' && 'code' in (payload as object),
    );
    if (!wrapped) {
      return { ok: true, status: response.status, data: payload, failure: null, message: '' };
    }

    const body = payload as Record<string, unknown>;
    if (Number(body.code) !== 0) {
      return {
        ok: false,
        status: response.status,
        data: null,
        failure: 'business',
        message: String(body.message ?? '业务拒绝'),
      };
    }
    return { ok: true, status: response.status, data: body.data, failure: null, message: '' };
  } catch (error) {
    // AbortController 只会被超时定时器触发：主动取消也归到超时，展示口径一致
    const aborted = error instanceof DOMException && error.name === 'AbortError';
    return {
      ok: false,
      status: 0,
      data: null,
      failure: aborted ? 'timeout' : 'network',
      message: aborted ? '请求超时' : '网络异常',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

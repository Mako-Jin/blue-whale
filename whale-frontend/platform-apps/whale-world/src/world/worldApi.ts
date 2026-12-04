// 城内唯一的接口出口（GET 取数 + POST/PUT 办事）。
//
// 为什么要有这一层：语言头、超时、401/403 分类、信封拆包、凭证口径这五件事，
// 原来在 overview / screenpage / orrery / mapground / metrics 各写了一遍——
// 结果就是接语言头时漏了四处，屏风上的数字成了英文、观星台和舆图司还是中文，
// 而且**不报错**。把口径收到一个函数里，新增请求天然继承，不靠人记。
//
// S10 起这里也走写：屏风里的「新建 / 审核 / 取消」必须与读同一套失败口径，
// 否则读失败说"登录已失效"、写失败弹一句 `HTTP 403`，同一个人同一分钟看到
// 两种说法。约定：只认 JSON 体；SSE（智囊院的对话流）与换票接口不走这里——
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

export interface WorldSendOptions extends WorldApiOptions {
  /**
   * JSON 请求体。
   *
   * <p>undefined 表示"没有体"（审核、取消这类只认路径的动作）；空对象是合法的
   * 有体请求——两者在 Spring 里不是一回事，`@RequestBody` 缺体会直接 400。</p>
   */
  body?: unknown;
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
 * 发一次带鉴权与语言头的请求，并把各种失败折成统一结果。
 *
 * <p><b>为什么响应体先读 text 再 parse。</b>写接口常见"200 + 空体"（后端只回
 * `Result.ok()`）：按 content-type 判 JSON 会把成功当失败；而 204 连 content-type
 * 都没有。先读文本、空则视为成功、非空再 parse，读写的成功口径就一致了。</p>
 *
 * @param method GET / POST / PUT / DELETE
 * @param path   接口路径（可自带查询串，会与 options.query 合并）
 * @param options token、超时、查询参数、请求体
 * @returns 统一结果对象；不抛异常
 */
async function worldRequest(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  options: WorldSendOptions,
): Promise<WorldApiResult> {
  if (!options.token) {
    return { ok: false, status: 0, data: null, failure: 'no-token', message: '未登录' };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(
    () => controller.abort(),
    options.timeoutMillis ?? DEFAULT_TIMEOUT,
  );
  const hasBody = method !== 'GET' && options.body !== undefined;

  try {
    const response = await fetch(`${path}${buildQuery(options.query)}`, {
      method,
      headers: {
        Authorization: `Bearer ${options.token}`,
        Accept: 'application/json',
        // 服务端按请求语言本地化出口文案；缓存里始终是中文
        ...languageHeaders(),
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      },
      body: hasBody ? JSON.stringify(options.body) : undefined,
      // 不种 cookie：鉴权全走 Bearer，带凭证只会让 401 的成因更难判断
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

    // 204 与"200 + 空体"都是成功：写接口只回 Result.ok() 是常态
    const text = await response.text();
    if (response.status === 204 || text.trim() === '') {
      return { ok: true, status: response.status, data: null, failure: null, message: '' };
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

    let payload: unknown;
    try {
      payload = JSON.parse(text);
    } catch {
      return {
        ok: false,
        status: response.status,
        data: null,
        failure: 'not-json',
        message: '响应不是合法 JSON',
      };
    }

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
        // 业务拒绝的原话是"为什么没成"，直接展示比"操作失败"有用得多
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

/**
 * 发一次带鉴权与语言头的 GET，并把各种失败折成统一结果。
 *
 * @param path 接口路径（可自带查询串，会与 options.query 合并）
 * @param options token、超时、查询参数
 * @returns 统一结果对象；不抛异常
 */
export async function worldGet(path: string, options: WorldApiOptions): Promise<WorldApiResult> {
  return worldRequest('GET', path, options);
}

/**
 * 发一次带鉴权与语言头的 POST（JSON 体），失败口径与 {@link worldGet} 完全一致。
 *
 * @param path 接口路径
 * @param options token、超时、JSON 请求体
 * @returns 统一结果对象；不抛异常
 */
export async function worldPost(path: string, options: WorldSendOptions): Promise<WorldApiResult> {
  return worldRequest('POST', path, options);
}

/**
 * 发一次带鉴权与语言头的 PUT（JSON 体），失败口径与 {@link worldGet} 完全一致。
 *
 * <p><b>为什么需要 PUT。</b>MES 的工单没有 `/{id}/dispatch`、`/{id}/start` 这类
 * 动作端点，状态是 {@code PUT /work-order/{id}} 里随整单一起换的字段。只发一个
 * `{status:'DISPATCHED'}` 会被 `@Valid` 的 `@NotBlank code/name` 拒掉，所以调用方
 * 必须交整单——这也是动作规格要支持 `body` 的原因。</p>
 *
 * @param path 接口路径
 * @param options token、超时、JSON 请求体
 * @returns 统一结果对象；不抛异常
 */
export async function worldPut(path: string, options: WorldSendOptions): Promise<WorldApiResult> {
  return worldRequest('PUT', path, options);
}

/**
 * 发一次带鉴权与语言头的 DELETE（通常无体），失败口径与 {@link worldGet} 完全一致。
 *
 * <p><b>为什么单独有一个。</b>编辑草稿是 PUT，删除草稿是 DELETE——后端把
 * 这两件事分开，前端不能拿 POST 顶。合同这类单据的删除只放开 DRAFT，
 * 拿 POST 打到 `/{id}` 会 405，而错误文案是框架给的，人看不出是"方法不对"。</p>
 *
 * @param path 接口路径
 * @param options token、超时（删除不带体）
 * @returns 统一结果对象；不抛异常
 */
export async function worldDelete(path: string, options: WorldApiOptions): Promise<WorldApiResult> {
  return worldRequest('DELETE', path, options);
}

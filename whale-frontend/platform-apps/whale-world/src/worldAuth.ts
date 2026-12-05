// 3D 独立应用的登录态与认证请求
//
// 3D 已从 2D 基座拆出，不再由 qiankun 注入 token：本模块负责登录、注册、
// 静默续期与退出，存储口径与 2D 各应用一致（accessToken 仅内存，刷新依赖 HttpOnly Cookie）。

import {
  bootstrapAuth as sharedBootstrap,
  createAuthStorage,
  getCsrfToken,
} from '@bluewhale/whale-auth';

/** 3D 侧用户缓存结构（字段与 admin 基本一致，权限按需懒加载） */
export interface WorldUser {
  userId?: number | string;
  tenantId?: number | string;
  tenantCode?: string;
  username: string;
  nickname: string;
  roles: string[];
  permissions?: string[];
}

const storage = createAuthStorage<WorldUser>({
  accessTokenKey: 'whale_world_access_token',
  userKey: 'whale_world_user',
});

/** 读取 accessToken（内存态） */
export const getWorldToken = storage.getToken;

/** 读取权限码；未拉取过 /auth/me 时返回 null（城民只回本地台词） */
export function getWorldPermissions(): string[] | null {
  return storage.getCurrentUser()?.permissions ?? null;
}

/** 清除登录态 */
export function clearWorldAuth(): void {
  storage.clearAuth();
}

/** 订阅登录态变化（登录/退出/静默续期后触发） */
export function subscribeWorldAuth(listener: () => void): () => void {
  return storage.subscribeCurrentUser(listener);
}

/** 后端统一响应体 */
interface ResultEnvelope<T> {
  code?: number;
  message?: string;
  data?: T;
}

/** 登录/刷新响应（仅取 3D 需要的字段） */
interface LoginPayload {
  accessToken: string;
  userId?: number | string;
  tenantId?: number | string;
  username: string;
  nickname: string;
  roles: string[];
  mustChangePassword?: boolean;
}

/** 注册策略 */
export interface WorldRegistrationPolicy {
  tenantCode: string;
  tenantName: string;
  selfRegisterEnabled: boolean;
  captchaEnabled: boolean;
}

/** 注册验证码挑战 */
export interface WorldCaptchaChallenge {
  captchaId: string;
  /** 算术题目，如 3 + 7 = ? */
  question: string;
  ttlSeconds: number;
}

/** 注册请求 */
export interface WorldRegisterPayload {
  tenantCode?: string;
  username: string;
  password: string;
  nickname?: string;
  captchaId?: string;
  captchaAnswer?: string;
}

/**
 * 解析后端响应。
 *
 * @param response fetch 响应
 * @returns 结果体；HTTP 非 2xx 且无业务码时抛出可读错误
 */
async function parseResult<T>(response: Response): Promise<ResultEnvelope<T>> {
  let payload: ResultEnvelope<T> | null = null;
  try {
    payload = (await response.json()) as ResultEnvelope<T>;
  } catch {
    payload = null;
  }
  if (!response.ok || !payload || payload.code !== 0) {
    const message = payload?.message || `HTTP ${response.status}`;
    throw new Error(message);
  }
  return payload;
}

/**
 * 用登录响应落盘登录态
 *
 * @param data 登录响应
 * @param tenantCode 当前租户编码
 */
function saveLogin(data: LoginPayload, tenantCode?: string): void {
  storage.setToken(data.accessToken);
  const current = storage.getCurrentUser();
  storage.saveCurrentUser({
    userId: data.userId ?? current?.userId,
    tenantId: data.tenantId ?? current?.tenantId,
    tenantCode: tenantCode?.trim() || current?.tenantCode,
    username: data.username || current?.username || '',
    nickname: data.nickname || current?.nickname || '',
    roles: data.roles?.length ? data.roles : (current?.roles ?? []),
    permissions: current?.permissions,
  });
}

/**
 * 拉取当前用户权限码（登录后调用，失败不阻断进入世界）
 */
export async function refreshWorldMe(): Promise<void> {
  const token = storage.getToken();
  if (!token) {
    return;
  }
  try {
    const response = await fetch('/auth/v1/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      return;
    }
    const payload = (await response.json()) as ResultEnvelope<{
      userId: number | string;
      tenantId?: number | string;
      username: string;
      nickname: string;
      roles: string[];
      permissions: string[];
    }>;
    if (payload.code !== 0 || !payload.data) {
      return;
    }
    const current = storage.getCurrentUser();
    storage.saveCurrentUser({
      ...(current ?? {
        username: payload.data.username,
        nickname: payload.data.nickname,
        roles: [],
      }),
      userId: payload.data.userId,
      tenantId: payload.data.tenantId ?? current?.tenantId,
      username: payload.data.username || current?.username || '',
      nickname: payload.data.nickname || current?.nickname || '',
      roles: payload.data.roles ?? [],
      permissions: payload.data.permissions ?? [],
    });
  } catch {
    // 权限拉取失败只影响在线问数，不阻断 3D 世界
  }
}

/**
 * 登录并落盘令牌
 *
 * @param username 用户名
 * @param password 明文口令
 * @param tenantCode 租户编码（空表示默认租户）
 */
export async function worldLogin(
  username: string,
  password: string,
  tenantCode?: string,
): Promise<void> {
  const response = await fetch('/auth/v1/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      tenantCode: tenantCode?.trim() || undefined,
      username,
      password,
    }),
  });
  const payload = await parseResult<LoginPayload>(response);
  if (!payload.data) {
    throw new Error('登录响应缺少数据');
  }
  saveLogin(payload.data, tenantCode);
  await refreshWorldMe();
}

/**
 * 自助注册账号（注册后仍需登录）
 *
 * @param payload 注册请求
 */
export async function worldRegister(payload: WorldRegisterPayload): Promise<void> {
  const response = await fetch('/auth/v1/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tenantCode: payload.tenantCode?.trim() || undefined,
      username: payload.username,
      password: payload.password,
      nickname: payload.nickname?.trim() || undefined,
      captchaId: payload.captchaId,
      captchaAnswer: payload.captchaAnswer,
    }),
  });
  await parseResult<unknown>(response);
}

/**
 * 签发注册验证码
 *
 * @returns 验证码挑战
 */
export async function worldRegistrationCaptcha(): Promise<WorldCaptchaChallenge> {
  const response = await fetch('/auth/v1/register/captcha');
  const payload = await parseResult<WorldCaptchaChallenge>(response);
  if (!payload.data) {
    throw new Error('验证码响应缺少数据');
  }
  return payload.data;
}

/**
 * 查询租户注册策略
 *
 * @param tenantCode 租户编码
 * @returns 注册策略
 */
export async function worldRegistrationPolicy(
  tenantCode?: string,
): Promise<WorldRegistrationPolicy> {
  const query = tenantCode?.trim() ? `?tenantCode=${encodeURIComponent(tenantCode.trim())}` : '';
  const response = await fetch(`/auth/v1/register/policy${query}`);
  const payload = await parseResult<WorldRegistrationPolicy>(response);
  if (!payload.data) {
    throw new Error('注册策略响应缺少数据');
  }
  return payload.data;
}

/**
 * 启动静默续期：刷新 Cookie 有效则恢复登录态
 *
 * @returns 已登录返回 true
 */
export async function bootstrapWorldAuth(): Promise<boolean> {
  const ok = await sharedBootstrap({
    hasToken: () => storage.getToken() !== null,
    setToken: (token) => storage.setToken(token),
    baseUrl: '',
    onSuccess: (data) => saveLogin(data),
  });
  if (ok) {
    await refreshWorldMe();
  }
  return ok;
}

/**
 * 登出：先尝试服务端撤销令牌，失败也清本地
 */
export async function worldLogout(): Promise<void> {
  const token = storage.getToken();
  try {
    if (token) {
      const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
      const csrf = getCsrfToken();
      if (csrf) {
        headers['X-CSRF-Token'] = csrf;
      }
      await fetch('/auth/v1/logout', { method: 'POST', headers, credentials: 'include' });
    }
  } catch {
    // 离线/服务端异常不阻断本地退出
  } finally {
    clearWorldAuth();
  }
}

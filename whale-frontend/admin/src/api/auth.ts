// whale-service-auth 真实认证 API 客户端（经网关转发）
// 后端统一响应体：{ code, message, data }，code=0 表示成功
// 本模块是「登出令牌黑名单」前端联调入口（REQ-SEC-003）

import { AppEvents, eventBus } from '@bluewhale/whale-common-tools';

import { get, post } from './client';
import {
  clearAuth,
  getCurrentUser,
  saveCurrentUser,
  saveLogin,
  type AuthMeResponse,
  type LoginResponse,
} from './token';

export type { AuthMeResponse, LoginResponse, UserInfo } from './token';
export { bootstrapAuth, clearAuth, getCurrentUser, getToken } from './token';
// Cookie 静默续期：显式刷新入口（401 自动续期链路由 http 客户端内置，见 http.ts#refreshSession）
export { refreshSession as refresh } from './client';

// 登录：POST /auth/login（网关白名单，免 JWT）
// tenantCode 为租户编码，留空由后端回落到默认租户 default（Wave 5.54 Phase 0）
export async function login(
  username: string,
  password: string,
  tenantCode?: string,
): Promise<LoginResponse> {
  const data = await post<LoginResponse>('/auth/v1/login', {
    tenantCode: tenantCode?.trim() || undefined,
    username,
    password,
  });
  saveLogin(data, tenantCode);
  // 审计：登录成功留痕（敏感字段由 tracker 统一脱敏）
  eventBus.emit(AppEvents.AUTH_LOGIN, { username, roles: data.roles });
  return data;
}

// 当前登录用户：GET /auth/me（需 accessToken）——用于校验令牌有效性并刷新权限码
export async function fetchMe(): Promise<AuthMeResponse> {
  const me = await get<AuthMeResponse>('/auth/v1/me');
  const user = getCurrentUser();
  const beforePermissions = (user?.permissions ?? []).join(',');
  saveCurrentUser({
    ...(user ?? { username: me.username, nickname: me.nickname, roles: [] }),
    userId: me.userId,
    tenantId: me.tenantId ?? user?.tenantId,
    username: me.username,
    nickname: me.nickname,
    roles: me.roles ?? [],
    permissions: me.permissions ?? [],
    menus: me.menus ?? [],
  });
  // 审计：权限集发生变化（含首次授权）时留痕
  if (beforePermissions !== (me.permissions ?? []).join(',')) {
    eventBus.emit(AppEvents.AUTH_PERMISSION_CHANGE, {
      userId: me.userId,
      username: me.username,
      permissions: me.permissions ?? [],
    });
  }
  return me;
}

/** 后端 MyTenantVO：GET /auth/tenants 列表项（Wave 5.54 Phase 5.1） */
export interface MyTenantVO {
  tenantId: string;
  tenantCode: string;
  tenantName: string;
  /** 是否为当前令牌所在租户 */
  current: boolean;
}

// 我的租户：GET /auth/tenants（仅需登录）——切换器数据源
export async function listMyTenants(): Promise<MyTenantVO[]> {
  return get<MyTenantVO[]>('/auth/v1/tenants');
}

// 切换租户：POST /auth/tenant/switch（Wave 5.54 Phase 5.2）
// 成功即落盘新令牌与目标租户编码；失败不改变本地登录态，由调用方提示
export async function switchTenant(tenantId: string, tenantCode: string): Promise<LoginResponse> {
  const data = await post<LoginResponse>('/auth/v1/tenant/switch', {
    tenantId,
  });
  saveLogin(data, tenantCode);
  return data;
}

/** 租户注册策略：GET /auth/v1/register/policy（登录前免 JWT） */
export interface RegistrationPolicy {
  tenantCode: string;
  tenantName: string;
  /** 是否允许自助注册 */
  selfRegisterEnabled: boolean;
  /** 注册是否要求验证码 */
  captchaEnabled: boolean;
}

/** 注册验证码挑战：GET /auth/v1/register/captcha（登录前免 JWT） */
export interface CaptchaChallenge {
  captchaId: string;
  /** 算术题目，如 3 + 7 = ? */
  question: string;
  /** 有效期（秒） */
  ttlSeconds: number;
}

/** 自助注册请求体 */
export interface RegisterPayload {
  tenantCode?: string;
  username: string;
  password: string;
  nickname?: string;
  email?: string;
  /** 租户开启验证码时必填 */
  captchaId?: string;
  /** 租户开启验证码时必填 */
  captchaAnswer?: string;
}

/** 查询租户注册策略：决定登录页是否展示「注册账号」入口 */
export async function getRegistrationPolicy(tenantCode?: string): Promise<RegistrationPolicy> {
  return get<RegistrationPolicy>(
    '/auth/v1/register/policy',
    tenantCode ? { tenantCode } : undefined,
  );
}

/** 签发注册验证码：仅在注册策略 captchaEnabled 为 true 时调用 */
export async function getRegistrationCaptcha(): Promise<CaptchaChallenge> {
  return get<CaptchaChallenge>('/auth/v1/register/captcha');
}

/** 自助注册账号：成功后需再走登录接口获取令牌 */
export async function register(payload: RegisterPayload): Promise<void> {
  await post<void>('/auth/v1/register', payload);
}

// 登出：POST /auth/logout（需 accessToken；CSRF 头由 http 客户端自动回传，服务端清刷新 Cookie）
export async function logout(): Promise<void> {
  const user = getCurrentUser();
  try {
    await post<void>('/auth/v1/logout');
  } catch {
    // 登出接口异常（离线/网络故障）不阻断本地登出，保证用户始终能退出
  } finally {
    // 审计：无论服务端登出是否成功，本地退出一律留痕（先于清态，保证上报能解析到当前用户）
    eventBus.emit(AppEvents.AUTH_LOGOUT, { userId: user?.userId, username: user?.username });
    clearAuth();
  }
}

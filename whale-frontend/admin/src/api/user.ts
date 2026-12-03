// 用户管理 API（经网关 → whale-service-auth /user）

import { del, get, post, put, type PageResult } from './client';

export interface UserVO {
  /** 后端 Long 序列化为字符串（雪花 ID） */
  id: string;
  username: string;
  nickname?: string;
  phone?: string;
  email?: string;
  avatar?: string;
  deptId?: string;
  status?: number;
  lastLoginTime?: string;
  createTime?: string;
  updateTime?: string;
}

export interface UserCreatePayload {
  username: string;
  password: string;
  nickname?: string;
  phone?: string;
  email?: string;
  avatar?: string;
  deptId?: string;
  status?: number;
}

export interface UserUpdatePayload {
  password?: string;
  nickname?: string;
  phone?: string;
  email?: string;
  avatar?: string;
  deptId?: string;
  status?: number;
}

export interface UserPageParams {
  keyword?: string;
  current: number;
  size: number;
}

export function pageUsers(params: UserPageParams): Promise<PageResult<UserVO>> {
  return get<PageResult<UserVO>>('/user/v1/page', { ...params });
}

export function getUser(id: string): Promise<UserVO> {
  return get<UserVO>(`/user/v1/${id}`);
}

export function createUser(payload: UserCreatePayload): Promise<UserVO> {
  return post<UserVO>('/user/v1', payload);
}

export function updateUser(id: string, payload: UserUpdatePayload): Promise<UserVO> {
  return put<UserVO>(`/user/v1/${id}`, payload);
}

export function deleteUser(id: string): Promise<void> {
  return del<void>(`/user/v1/${id}`);
}

/** 管理员重置口令响应：一次性临时口令仅在本次响应展示（REQ-SEC-023） */
export interface ResetPasswordVO {
  /** 后端 Long 序列化为字符串 */
  userId: string;
  username: string;
  /** 系统生成的一次性临时口令（明文仅返回这一次，落库仅密文） */
  temporaryPassword: string;
  /** 目标账号下次登录必须改密 */
  mustChangePassword: boolean;
}

export function resetUserPassword(id: string): Promise<ResetPasswordVO> {
  return put<ResetPasswordVO>(`/user/v1/${id}/password`);
}

export function changeUserStatus(id: string, status: number): Promise<void> {
  return put<void>(`/user/v1/${id}/status`, { status });
}

export function getUserRoleIds(id: string): Promise<string[]> {
  return get<string[]>(`/user/v1/${id}/roles`);
}

export function assignUserRoles(id: string, roleIds: string[]): Promise<void> {
  return post<void>(`/user/v1/${id}/roles`, { roleIds });
}

/** 启用申请状态（双人复核） */
export type UserEnableRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

/** 用户启用申请 */
export interface UserEnableRequestVO {
  /** 后端 Long 序列化为字符串 */
  id: string;
  userId: string;
  status: UserEnableRequestStatus;
  reason?: string;
  requestedBy?: string;
  requestedAt?: string;
  decidedBy?: string;
  decidedAt?: string;
  decisionRemark?: string;
}

export interface UserEnableRequestPageParams {
  status?: UserEnableRequestStatus;
  current: number;
  size: number;
}

/** 提交启用申请：需另一名管理员批准后才真正启用（三员双人复核） */
export function requestUserEnable(id: string, reason?: string): Promise<string> {
  return post<string>(`/user/v1/${id}/enable-request`, { reason });
}

export function pageUserEnableRequests(
  params: UserEnableRequestPageParams,
): Promise<PageResult<UserEnableRequestVO>> {
  return get<PageResult<UserEnableRequestVO>>('/user/v1/enable-request/page', { ...params });
}

export function approveUserEnableRequest(requestId: string, remark?: string): Promise<void> {
  return post<void>(`/user/v1/enable-request/${requestId}/approve`, { remark });
}

export function rejectUserEnableRequest(requestId: string, remark?: string): Promise<void> {
  return post<void>(`/user/v1/enable-request/${requestId}/reject`, { remark });
}

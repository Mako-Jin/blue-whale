// 数据策略 API（ABAC-M1，经网关 → whale-service-auth /auth/v1/abac/policy）
// 权限码：sys:auth:abac:list / sys:auth:abac:edit

import { del, get, post, put, type PageResult } from './client';

/** 数据策略（字段对齐后端 AbacPolicyResponse） */
export interface AbacPolicyVO {
  /** 后端 Long 序列化为字符串 */
  id: string;
  policyCode: string;
  policyName: string;
  /** 数据资源模式（data:crm:customer / data:crm:* / *） */
  resourcePattern: string;
  /** 动作（READ / UPDATE / EXPORT / DELETE / *） */
  action: string;
  /** 主体类型（USER / ROLE / DEPT / ALL） */
  subjectType: string;
  /** 主体值（用户 ID / 角色编码 / 部门 ID / *） */
  subjectValue: string;
  /** 效果（ALLOW / DENY） */
  effect: string;
  conditionJson?: string;
  priority?: number;
  /** 1 启用 / 0 停用 */
  status?: number;
  description?: string;
  createTime?: string;
  updateTime?: string;
}

/** 数据策略保存入参（字段对齐后端 AbacPolicySaveRequest） */
export interface AbacPolicySavePayload {
  policyCode?: string;
  policyName: string;
  resourcePattern: string;
  action: string;
  subjectType: string;
  subjectValue: string;
  effect: string;
  conditionJson?: string;
  priority?: number;
  status?: number;
  description?: string;
}

export interface AbacPolicyPageParams {
  keyword?: string;
  subjectType?: string;
  effect?: string;
  status?: number;
  current: number;
  size: number;
}

/** 分页查询数据策略 */
export function pageAbacPolicies(
  params: AbacPolicyPageParams,
): Promise<PageResult<AbacPolicyVO>> {
  return get<PageResult<AbacPolicyVO>>('/auth/v1/abac/policy/page', { ...params });
}

/** 新增数据策略 */
export function createAbacPolicy(payload: AbacPolicySavePayload): Promise<AbacPolicyVO> {
  return post<AbacPolicyVO>('/auth/v1/abac/policy', payload);
}

/** 编辑数据策略 */
export function updateAbacPolicy(
  id: string,
  payload: AbacPolicySavePayload,
): Promise<AbacPolicyVO> {
  return put<AbacPolicyVO>(`/auth/v1/abac/policy/${id}`, payload);
}

/** 删除数据策略 */
export function deleteAbacPolicy(id: string): Promise<void> {
  return del<void>(`/auth/v1/abac/policy/${id}`);
}

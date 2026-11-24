// 当前登录用户的个人配置 API（经网关 → whale-service-auth /auth/v1/user-config）
// 登录用户自助读写自己的配置，无需权限码；服务端按租户隔离。

import { get, put } from './client';

/** 用户配置项（字段对齐后端 UserConfigResponse） */
export interface UserConfigVO {
  configKey: string;
  configValue?: string;
}

/** 查询当前用户在本租户的配置（可按配置键前缀过滤） */
export function listUserConfig(prefix?: string): Promise<UserConfigVO[]> {
  return get<UserConfigVO[]>('/auth/v1/user-config', prefix ? { prefix } : undefined);
}

/** 写入（upsert）一条当前用户配置 */
export function saveUserConfig(configKey: string, configValue: string): Promise<void> {
  return put<void>('/auth/v1/user-config', { configKey, configValue });
}

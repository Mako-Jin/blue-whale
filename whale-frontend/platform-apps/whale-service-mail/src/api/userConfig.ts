// 当前登录用户的个人配置 API（经网关 → whale-service-auth /auth/v1/user-config）
//
// 登录用户自助读写自己的配置，无需权限码；服务端按租户隔离。
// 邮箱应用只用它存界面语言偏好 `ui.locale`：切语言后落库，换设备登录时跟随账号。

import { http } from './client';

/** 用户配置项（字段对齐 auth UserConfigVO） */
export interface UserConfigVO {
  /** 配置键 */
  configKey: string;
  /** 配置值（后端允许为空串） */
  configValue?: string;
}

/**
 * 查询当前用户在本租户的配置。
 *
 * @param prefix 配置键前缀（如 `ui.locale`）
 * @returns 配置项列表
 */
export function listUserConfig(prefix?: string): Promise<UserConfigVO[]> {
  return http.get<UserConfigVO[]>('/auth/v1/user-config', prefix ? { prefix } : undefined);
}

/**
 * 写入（upsert）一条当前用户配置。
 *
 * @param configKey 配置键
 * @param configValue 配置值
 */
export function saveUserConfig(configKey: string, configValue: string): Promise<void> {
  return http.put<void>('/auth/v1/user-config', { configKey, configValue });
}

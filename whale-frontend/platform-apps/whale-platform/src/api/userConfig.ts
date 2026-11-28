// 当前登录用户的个人配置 API（经网关 → whale-service-auth /auth/v1/user-config）
//
// 登录用户自助读写自己的配置，无需权限码；服务端按租户隔离。
// 通用键值端点：语言偏好 `ui.locale`（本文件当前唯一消费者）与通知偏好 `notify.*`
// 共用同一条路径，后者结构化的读写封装在 `./preferences`。

import { get, put } from './client';
import type { UserConfigItem } from './preferences';

export type { UserConfigItem };

/**
 * 查询当前用户在本租户的配置。
 *
 * @param prefix 配置键前缀（如 `ui.locale`）
 * @returns 配置项列表
 */
export function listUserConfig(prefix?: string): Promise<UserConfigItem[]> {
  return get<UserConfigItem[]>('/auth/v1/user-config', prefix ? { prefix } : undefined);
}

/**
 * 写入（upsert）一条当前用户配置。
 *
 * @param configKey 配置键
 * @param configValue 配置值
 */
export function saveUserConfig(configKey: string, configValue: string): Promise<void> {
  return put<void>('/auth/v1/user-config', { configKey, configValue });
}

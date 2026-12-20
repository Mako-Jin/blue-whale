// 页面登录内分享 API（M3）

import type { EntityId } from '@bluewhale/whale-common-tools';
import { http } from './client';
import type { DocPage, DocPageShare } from './types';

/** 创建分享参数 */
export interface ShareCreatePayload {
  /** 有效期天数，0 表示不限期 */
  expireDays?: number;
}

/** 页面分享接口 */
export const shareApi = {
  list: (pageId: EntityId) => http.get<DocPageShare[]>(`/doc/v1/page/${pageId}/share`),
  create: (pageId: EntityId, payload: ShareCreatePayload) =>
    http.post<DocPageShare>(`/doc/v1/page/${pageId}/share`, payload),
  revoke: (pageId: EntityId, shareId: EntityId) =>
    http.del<void>(`/doc/v1/page/${pageId}/share/${shareId}`),
  resolve: (token: string) => http.get<DocPage>(`/doc/v1/share/${encodeURIComponent(token)}`),
};

/** 生成登录内可读的分享完整地址 */
export function shareUrl(sharePath: string): string {
  const origin = window.location.origin;
  return `${origin}/doc${sharePath.replace(/^\/doc/, '')}`;
}

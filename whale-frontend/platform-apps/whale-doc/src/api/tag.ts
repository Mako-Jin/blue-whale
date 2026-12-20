// 文档标签 API（M2-5）

import type { EntityId } from '@bluewhale/whale-common-tools';
import { http } from './client';
import type { DocTag } from './types';

/** 创建 / 更新标签参数 */
export interface DocTagPayload {
  name: string;
  color?: string;
}

/** 标签接口 */
export const tagApi = {
  list: (spaceId: EntityId) => http.get<DocTag[]>(`/doc/v1/space/${spaceId}/tag`),
  create: (spaceId: EntityId, payload: DocTagPayload) =>
    http.post<DocTag>(`/doc/v1/space/${spaceId}/tag`, payload),
  update: (tagId: EntityId, payload: DocTagPayload) =>
    http.put<DocTag>(`/doc/v1/tag/${tagId}`, payload),
  remove: (tagId: EntityId) => http.del<void>(`/doc/v1/tag/${tagId}`),
  pageTags: (pageId: EntityId) => http.get<DocTag[]>(`/doc/v1/page/${pageId}/tag`),
  updatePageTags: (pageId: EntityId, tagIds: EntityId[]) =>
    http.put<DocTag[]>(`/doc/v1/page/${pageId}/tag`, { tagIds }),
};

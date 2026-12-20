// 页面评论 API

import type { EntityId } from '@bluewhale/whale-common-tools';
import { http } from './client';
import type { DocComment, DocCommentUnread } from './types';

/** 新增评论参数 */
export interface CommentCreatePayload {
  content: string;
  parentId?: EntityId;
  anchorBlockId?: string;
  anchorText?: string;
}

/** 评论接口 */
export const commentApi = {
  list: (pageId: EntityId, resolved?: boolean) =>
    http.get<DocComment[]>(
      `/doc/v1/page/${pageId}/comment`,
      resolved === undefined ? {} : { resolved },
    ),
  create: (pageId: EntityId, payload: CommentCreatePayload) =>
    http.post<DocComment>(`/doc/v1/page/${pageId}/comment`, payload),
  resolve: (commentId: EntityId, resolved: boolean) =>
    http.put<DocComment>(`/doc/v1/comment/${commentId}/resolve?resolved=${resolved}`, {}),
  remove: (commentId: EntityId) => http.del<void>(`/doc/v1/comment/${commentId}`),
  unread: (pageId: EntityId) => http.get<DocCommentUnread>(`/doc/v1/page/${pageId}/comment/unread`),
  markRead: (pageId: EntityId) =>
    http.post<DocCommentUnread>(`/doc/v1/page/${pageId}/comment/read`),
};

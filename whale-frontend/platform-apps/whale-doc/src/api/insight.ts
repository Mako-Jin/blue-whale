// 页面洞察 API：动态 / 反向链接 / 最近访问（M2-5）

import type { EntityId } from '@bluewhale/whale-common-tools';
import type { PageResult } from '@bluewhale/http';
import { http } from './client';
import type { DocActivity, DocBacklink, DocRecent } from './types';

/** 页面洞察接口 */
export const insightApi = {
  activity: (pageId: EntityId, current = 1, size = 20) =>
    http.get<PageResult<DocActivity>>(`/doc/v1/page/${pageId}/activity`, { current, size }),
  backlinks: (pageId: EntityId) => http.get<DocBacklink[]>(`/doc/v1/page/${pageId}/backlink`),
  recent: (limit = 10) => http.get<DocRecent[]>('/doc/v1/recent', { limit }),
};

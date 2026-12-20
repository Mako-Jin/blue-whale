// 版本历史 API

import type { EntityId } from '@bluewhale/whale-common-tools';
import type { PageResult } from '@bluewhale/http';
import { http } from './client';
import type { DocPageSaveResult, DocVersion } from './types';

/** 版本历史接口 */
export const versionApi = {
  page: (pageId: EntityId, current = 1, size = 20) =>
    http.get<PageResult<DocVersion>>(`/doc/v1/page/${pageId}/version/page`, { current, size }),
  detail: (pageId: EntityId, revision: number) =>
    http.get<DocVersion>(`/doc/v1/page/${pageId}/version/${revision}`),
  manual: (pageId: EntityId, changeSummary?: string) =>
    http.post<DocVersion>(`/doc/v1/page/${pageId}/version`, { changeSummary }),
  restore: (pageId: EntityId, revision: number) =>
    http.post<DocPageSaveResult>(`/doc/v1/page/${pageId}/version/${revision}/restore`),
};

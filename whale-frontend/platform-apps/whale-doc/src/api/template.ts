// 文档模板 API（M3）

import type { EntityId } from '@bluewhale/whale-common-tools';
import { http } from './client';
import type { DocJson, DocPage, DocPageType, DocTemplate } from './types';

/** 模板保存参数 */
export interface TemplateSavePayload {
  spaceId?: EntityId;
  name: string;
  description?: string;
  pageType?: DocPageType;
  icon?: string;
  contentJson?: DocJson | null;
  status?: number;
  sortNo?: number;
}

/** 从模板创建页面参数 */
export interface TemplateApplyPayload {
  spaceId: EntityId;
  parentId?: EntityId;
  title?: string;
  slug?: string;
}

/** 文档模板接口 */
export const templateApi = {
  list: (spaceId?: EntityId) =>
    http.get<DocTemplate[]>('/doc/v1/template', spaceId ? { spaceId } : undefined),
  detail: (id: EntityId) => http.get<DocTemplate>(`/doc/v1/template/${id}`),
  create: (payload: TemplateSavePayload) => http.post<DocTemplate>('/doc/v1/template', payload),
  update: (id: EntityId, payload: TemplateSavePayload) =>
    http.put<DocTemplate>(`/doc/v1/template/${id}`, payload),
  remove: (id: EntityId) => http.del<void>(`/doc/v1/template/${id}`),
  apply: (id: EntityId, payload: TemplateApplyPayload) =>
    http.post<DocPage>(`/doc/v1/template/${id}/apply`, payload),
};

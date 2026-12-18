// 接口/数据资源管理 API（经网关 → whale-service-auth /resource）

import { get, post, put, type PageResult } from './client';

/** 资源类型 */
export type ResourceType = 'API' | 'DATA_OBJECT' | 'FIELD' | 'MENU' | 'BUTTON';

/** 资源治理状态 */
export type ResourceAccessMode =
  | 'PERMISSION'
  | 'AUTHENTICATED'
  | 'WHITELIST'
  | 'INTERNAL'
  | 'ABAC'
  | 'UNGOVERNED';

/** 资源可见级别（接口文档两态） */
export type ResourceVisibility = 'INTERNAL' | 'EXTERNAL';

/** 接口文档模式 */
export type ApiDocMode = 'AUTO' | 'EXTERNAL_ONLY' | 'ALL';

export interface ResourceVO {
  /** 后端 Long 序列化为字符串 */
  id: string;
  resourceKey: string;
  resourceType: ResourceType | string;
  parentKey?: string;
  serviceName: string;
  httpMethod?: string;
  pathPattern?: string;
  resourceName: string;
  source?: string;
  accessMode: ResourceAccessMode | string;
  visibility: ResourceVisibility | string;
  status?: number;
  lastSeenAt?: string;
  lastSeenVersion?: string;
  createTime?: string;
  updateTime?: string;
  permCodes?: string[];
}

export interface ResourcePageParams {
  current: number;
  size: number;
  serviceName?: string;
  resourceType?: string;
  accessMode?: string;
  visibility?: string;
  keyword?: string;
  docView?: boolean;
}

export interface ResourceStatsVO {
  total: number;
  neverReported: number;
  byAccessMode: Record<string, number>;
  byResourceType: Record<string, number>;
}

export interface ResourceDiffVO {
  total: number;
  ungoverned: number;
  neverReported: number;
}

export interface ApiDocSettingVO {
  docMode: ApiDocMode | string;
  effectiveMode: ApiDocMode | string;
}

export interface OpenApiServiceVO {
  serviceName: string;
  apiCount: number;
}

export interface OpenApiDocVO {
  serviceName: string;
  effectiveMode: string;
  /** 已按文档两态裁剪的 OpenAPI 文档（openapi/info/paths/components 等） */
  document: Record<string, unknown>;
}

export function pageResources(params: ResourcePageParams): Promise<PageResult<ResourceVO>> {
  return get<PageResult<ResourceVO>>('/auth/v1/resource/page', { ...params });
}

export function getResourceStats(): Promise<ResourceStatsVO> {
  return get<ResourceStatsVO>('/auth/v1/resource/stats');
}

export function getResourceDiff(): Promise<ResourceDiffVO> {
  return get<ResourceDiffVO>('/auth/v1/resource/diff');
}

export function getDocSetting(): Promise<ApiDocSettingVO> {
  return get<ApiDocSettingVO>('/auth/v1/resource/doc-setting');
}

export function updateDocSetting(docMode: string): Promise<ApiDocSettingVO> {
  return put<ApiDocSettingVO>('/auth/v1/resource/doc-setting', { docMode });
}

export function syncResources(): Promise<ResourceDiffVO> {
  return post<ResourceDiffVO>('/auth/v1/resource/sync');
}

export function replaceResourcePermissions(id: string, permCodes: string[]): Promise<ResourceVO> {
  return put<ResourceVO>(`/auth/v1/resource/${id}/permissions`, { permCodes });
}

export function changeResourceAccessMode(id: string, accessMode: string): Promise<ResourceVO> {
  return put<ResourceVO>(`/auth/v1/resource/${id}/access-mode`, { accessMode });
}

export function whitelistResource(id: string, remark: string): Promise<ResourceVO> {
  return post<ResourceVO>(`/auth/v1/resource/${id}/whitelist`, { remark });
}

export function changeResourceVisibility(id: string, visibility: string): Promise<ResourceVO> {
  return put<ResourceVO>(`/auth/v1/resource/${id}/visibility`, { visibility });
}

export function listOpenApiServices(): Promise<OpenApiServiceVO[]> {
  return get<OpenApiServiceVO[]>('/auth/v1/resource/openapi/services');
}

export function getOpenApiDoc(serviceName: string): Promise<OpenApiDocVO> {
  return get<OpenApiDocVO>(`/auth/v1/resource/openapi/${encodeURIComponent(serviceName)}`);
}

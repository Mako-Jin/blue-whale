// 文件 API（经网关 → whale-file /file）
// 上传/下载走原生 fetch：上传不能手动设置 Content-Type（需保留浏览器生成的 boundary），
// 下载需要读取二进制 blob，统一 HTTP 客户端只解析 JSON 信封，故不复用。

import { tt } from '../i18n/t';
import { del, get, put, type PageResult, type Result } from './client';
import { getToken } from './token';

export interface FileInfoVO {
  /** 后端 Long 序列化为字符串（雪花 ID） */
  id: string;
  fileName?: string;
  originalName?: string;
  bucket?: string;
  objectKey?: string;
  /** 后端 Long 序列化为字符串（字节数） */
  fileSize?: string;
  contentType?: string;
  md5?: string;
  /** 后端 Long 序列化为字符串 */
  uploaderId?: string;
  createTime?: string;
}

export interface FilePageParams {
  originalName?: string;
  bucket?: string;
  /** 是否仅查本人上传的文件（管理员「我的文件」视图） */
  onlyMine?: boolean;
  current: number;
  size: number;
}

/** 三维存储配额（GET /file/v1/quota），后端 Long 序列化为字符串 */
export interface FileQuotaVO {
  /** 个人维度（原契约字段，保持不变） */
  usedBytes?: string;
  quotaBytes?: string;
  remainingBytes?: string;
  unlimited?: boolean;
  /** 租户维度：无租户上下文时 unlimited=true 且用量为 0 */
  tenantUsedBytes?: string;
  tenantQuotaBytes?: string;
  tenantRemainingBytes?: string;
  tenantUnlimited?: boolean;
  /** 当前桶维度：无租户上下文时 bucket 为空且 unlimited=true */
  bucket?: string;
  bucketUsedBytes?: string;
  bucketQuotaBytes?: string;
  bucketRemainingBytes?: string;
  bucketUnlimited?: boolean;
}

/** 单桶配额用量（GET /file/v1/quota/buckets） */
export interface FileBucketQuotaVO {
  bucket?: string;
  usedBytes?: string;
  quotaBytes?: string;
  remainingBytes?: string;
  unlimited?: boolean;
}

/** 上传接口返回的文件标识 */
interface FileUploadVO {
  /** 后端 Long 序列化为字符串 */
  id: string;
  fileName?: string;
  originalName?: string;
  bucket?: string;
  objectKey?: string;
  /** 后端 Long 序列化为字符串（字节数） */
  fileSize?: string;
  contentType?: string;
}

export function pageFiles(params: FilePageParams): Promise<PageResult<FileInfoVO>> {
  return get<PageResult<FileInfoVO>>('/file/v1/page', { ...params });
}

/** 查询个人、租户、桶三维存储配额与用量 */
export function getFileQuota(): Promise<FileQuotaVO> {
  return get<FileQuotaVO>('/file/v1/quota');
}

/** 查询当前租户下各桶的配额用量（租户管理员视图） */
export function getFileQuotaBuckets(): Promise<FileBucketQuotaVO[]> {
  return get<FileBucketQuotaVO[]>('/file/v1/quota/buckets');
}

/** 当前租户的生效配额设置；source=GLOBAL 表示尚无租户覆盖 */
export interface FileQuotaSettingsVO {
  tenantId?: string;
  tenantBytes?: string;
  bucketBytes?: string;
  source?: string;
}

/** 保存租户配额覆盖；只能操作当前租户上下文 */
export interface FileQuotaSettingsInput {
  tenantBytes: string;
  bucketBytes: string;
}

export function getFileQuotaSettings(): Promise<FileQuotaSettingsVO> {
  return get<FileQuotaSettingsVO>('/file/v1/quota/settings');
}

export function saveFileQuotaSettings(input: FileQuotaSettingsInput): Promise<FileQuotaSettingsVO> {
  return put<FileQuotaSettingsVO>('/file/v1/quota/settings', input);
}

export function deleteFile(id: string): Promise<void> {
  return del<void>(`/file/v1/${id}`);
}

/** 构造仅含 Authorization 的请求头（token 缺失时不加） */
function authHeaders(): HeadersInit {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** 上传文件：multipart/form-data，由浏览器自动补齐 boundary */
export async function uploadFile(file: File, bucket?: string): Promise<FileUploadVO> {
  const formData = new FormData();
  formData.append('file', file);
  if (bucket) {
    formData.append('bucket', bucket);
  }

  const response = await fetch('/file/v1/upload', {
    method: 'POST',
    headers: authHeaders(),
    body: formData,
  });
  const payload = (await response.json().catch(() => null)) as Result<FileUploadVO> | null;
  if (!response.ok || !payload || payload.code !== 0) {
    throw new Error(payload?.message ?? tt('file.uploadFailedHttp', { status: response.status }));
  }
  return payload.data;
}

/** 下载文件：取 blob 后用临时 <a download> 触发保存 */
export async function downloadFile(id: string, filename?: string): Promise<void> {
  const response = await fetch(`/file/v1/${id}/download`, {
    method: 'GET',
    headers: authHeaders(),
  });
  if (!response.ok) {
    throw new Error(tt('file.downloadFailedHttp', { status: response.status }));
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename ?? `file-${id}`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

package com.bluewhale.file.model.result;

/**
 * 单桶配额用量结果（租户管理员视图）。
 *
 * @param bucket 桶名称
 * @param usedBytes 已用字节数（含版本行，与上传校验同口径）
 * @param quotaBytes 生效的单桶配额；不限时为 0
 * @param remainingBytes 剩余字节数；不限时为 0
 * @param unlimited 是否不限配额
 * @author BlueWhale
 */
public record FileBucketQuotaResult(String bucket, long usedBytes, long quotaBytes,
                                    long remainingBytes, boolean unlimited) {
}

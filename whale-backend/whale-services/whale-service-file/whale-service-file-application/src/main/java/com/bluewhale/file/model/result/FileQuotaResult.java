package com.bluewhale.file.model.result;

/**
 * 存储配额用量结果：个人、租户、桶三个维度。
 *
 * <p>原四字段（个人维度）保持兼容：{@code usedBytes/quotaBytes/remainingBytes/unlimited}。
 * 新增的租户与桶维度只在存在租户上下文时计量——行级租户插件在上下文为空时直接放行，
 * 此时聚合会跨租户，按全局用量展示会误导调用方，故统一返回「不限 + 零用量」。</p>
 *
 * @param usedBytes 个人已用字节数
 * @param quotaBytes 个人生效配额字节数；不限时为 0
 * @param remainingBytes 个人剩余字节数
 * @param unlimited 个人是否不限配额
 * @param tenantUsedBytes 租户已用字节数；无租户上下文时为 0
 * @param tenantQuotaBytes 租户生效配额字节数；不限时为 0
 * @param tenantRemainingBytes 租户剩余字节数
 * @param tenantUnlimited 租户是否不限配额
 * @param bucket 生效桶名；无租户上下文时为 {@code null}
 * @param bucketUsedBytes 当前桶已用字节数；无租户上下文时为 0
 * @param bucketQuotaBytes 当前桶生效配额字节数；不限时为 0
 * @param bucketRemainingBytes 当前桶剩余字节数
 * @param bucketUnlimited 当前桶是否不限配额
 * @author BlueWhale
 */
public record FileQuotaResult(long usedBytes, long quotaBytes, long remainingBytes, boolean unlimited,
                              long tenantUsedBytes, long tenantQuotaBytes, long tenantRemainingBytes,
                              boolean tenantUnlimited, String bucket, long bucketUsedBytes,
                              long bucketQuotaBytes, long bucketRemainingBytes, boolean bucketUnlimited) {

    /**
     * 兼容仅关心个人维度的调用方（既有单测与内网直调）。
     *
     * @param usedBytes 个人已用字节数
     * @param quotaBytes 个人配额字节数
     * @param remainingBytes 个人剩余字节数
     * @param unlimited 个人是否不限
     */
    public FileQuotaResult(long usedBytes, long quotaBytes, long remainingBytes, boolean unlimited) {
        this(usedBytes, quotaBytes, remainingBytes, unlimited,
                0L, 0L, 0L, true, null, 0L, 0L, 0L, true);
    }

    /**
     * 计算剩余字节数：不限配额时固定为 0，避免前端把 0 误读成「已满」。
     *
     * @param quotaBytes 上限
     * @param usedBytes 已用
     * @return 剩余字节数
     */
    public static long remaining(long quotaBytes, long usedBytes) {
        return quotaBytes <= 0 ? 0L : Math.max(quotaBytes - usedBytes, 0L);
    }
}

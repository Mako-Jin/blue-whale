package com.bluewhale.file.model.response;

import lombok.Data;

import java.io.Serializable;

/**
 * 存储配额响应：个人、租户、桶三个维度。
 *
 * <p>个人维度四字段为既有契约，保持不变；租户与桶维度在无租户上下文时返回
 * {@code unlimited=true} 与零用量。</p>
 *
 * @author BlueWhale
 */
@Data
public class FileQuotaResponse implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long usedBytes;
    private Long quotaBytes;
    private Long remainingBytes;
    private Boolean unlimited;

    private Long tenantUsedBytes;
    private Long tenantQuotaBytes;
    private Long tenantRemainingBytes;
    private Boolean tenantUnlimited;

    private String bucket;
    private Long bucketUsedBytes;
    private Long bucketQuotaBytes;
    private Long bucketRemainingBytes;
    private Boolean bucketUnlimited;
}

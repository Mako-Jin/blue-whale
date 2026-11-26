package com.bluewhale.file.domain.model.vo;

/**
 * 租户配额覆盖设置：一行对应一个租户。
 *
 * @param tenantId 租户 ID
 * @param tenantBytes 租户级配额字节数；{@code <=0} 表示该维度不限
 * @param bucketBytes 单桶配额字节数；{@code <=0} 表示该维度不限
 * @author BlueWhale
 */
public record TenantQuotaSetting(Long tenantId, long tenantBytes, long bucketBytes) {
}

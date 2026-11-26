package com.bluewhale.file.model.result;

/**
 * 当前租户的生效配额设置。
 *
 * @param tenantId 租户 ID；无租户上下文时为 {@code null}
 * @param tenantBytes 生效的租户配额字节数
 * @param bucketBytes 生效的单桶配额字节数
 * @param source 设置来源：{@code GLOBAL}（全局默认）或 {@code OVERRIDE}（租户覆盖）
 * @author BlueWhale
 */
public record FileQuotaSettingsResult(Long tenantId, long tenantBytes, long bucketBytes, String source) {

    /** 设置来源：全局默认 */
    public static final String SOURCE_GLOBAL = "GLOBAL";

    /** 设置来源：租户覆盖 */
    public static final String SOURCE_OVERRIDE = "OVERRIDE";
}

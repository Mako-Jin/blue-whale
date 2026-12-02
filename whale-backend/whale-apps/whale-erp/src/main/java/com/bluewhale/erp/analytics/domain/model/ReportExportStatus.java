package com.bluewhale.erp.analytics.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;

/**
 * 报表异步导出任务状态。
 *
 * <p>状态机：{@code PENDING} → {@code RUNNING} → {@code SUCCESS} / {@code FAILED}，
 * 只允许单向流转，失败态不自动重试。</p>
 *
 * @author BlueWhale
 */
public enum ReportExportStatus {

    /** 待执行 */
    PENDING,

    /** 执行中 */
    RUNNING,

    /** 成功 */
    SUCCESS,

    /** 失败 */
    FAILED;

    /**
     * 解析导出任务状态编码。
     *
     * @param code 状态编码
     * @return 状态枚举
     */
    public static ReportExportStatus from(String code) {
        if (code == null || code.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED, "导出任务状态不能为空");
        }
        try {
            return valueOf(code.trim().toUpperCase());
        } catch (IllegalArgumentException exception) {
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED, "导出任务状态非法：" + code);
        }
    }
}

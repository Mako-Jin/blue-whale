package com.bluewhale.erp.analytics.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;

/**
 * 报表计划通知任务状态。
 *
 * <p>状态机：{@code PENDING} → {@code SUCCESS}（投递成功）或 {@code FAILED}（重试次数耗尽）。</p>
 *
 * @author BlueWhale
 */
public enum ReportNotifyStatus {

    /** 待投递（含等待重试） */
    PENDING,

    /** 投递成功 */
    SUCCESS,

    /** 重试耗尽，终止 */
    FAILED;

    /**
     * 解析通知任务状态编码。
     *
     * @param code 状态编码
     * @return 状态枚举
     */
    public static ReportNotifyStatus from(String code) {
        if (code == null || code.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED, "通知任务状态不能为空");
        }
        try {
            return valueOf(code.trim().toUpperCase());
        } catch (IllegalArgumentException exception) {
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED, "通知任务状态非法：" + code);
        }
    }
}

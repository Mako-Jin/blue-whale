package com.bluewhale.erp.qc.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.time.LocalDate;

/**
 * FMEA 失效模式与影响分析聚合（PFMEA 条目）。
 *
 * <p>不变量：物料编码、过程/工序、失效模式必填；S/O/D 取值 1–10；
 * RPN = S × O × D 由领域计算；已关闭条目不可重新打开，关闭前必须填写改进措施。</p>
 *
 * @author BlueWhale
 */
@Data
public class Fmea {

    /** 物料名称最大长度 */
    private static final int ITEM_NAME_MAX_LENGTH = 128;

    /** 过程名称最大长度 */
    private static final int PROCESS_NAME_MAX_LENGTH = 128;

    /** 失效模式最大长度 */
    private static final int FAILURE_MODE_MAX_LENGTH = 255;

    /** 失效影响/原因最大长度 */
    private static final int ANALYSIS_MAX_LENGTH = 500;

    /** 改进措施最大长度 */
    private static final int ACTION_MAX_LENGTH = 500;

    /** 责任人最大长度 */
    private static final int RESPONSIBLE_MAX_LENGTH = 128;

    /** 备注最大长度 */
    private static final int REMARK_MAX_LENGTH = 255;

    /** 评分下限 */
    private static final int SCORE_MIN = 1;

    /** 评分上限 */
    private static final int SCORE_MAX = 10;

    /** 主键 */
    private Long id;

    /** FMEA 编号 */
    private String fmeaNo;

    /** 物料编码 */
    private String itemCode;

    /** 物料名称快照 */
    private String itemName;

    /** 过程/工序名称 */
    private String processName;

    /** 失效模式 */
    private String failureMode;

    /** 失效影响 */
    private String failureEffect;

    /** 失效原因 */
    private String failureCause;

    /** 严重度（1-10） */
    private Integer severity;

    /** 频度（1-10） */
    private Integer occurrence;

    /** 探测度（1-10） */
    private Integer detection;

    /** 风险优先数 RPN = S × O × D */
    private Integer rpn;

    /** 改进/预防措施 */
    private String actionPlan;

    /** 责任人 */
    private String responsible;

    /** 计划完成日期 */
    private LocalDate targetDate;

    /** 状态：OPEN / IN_PROGRESS / CLOSED */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 校验新建数据并计算 RPN。
     */
    public void validateForCreate() {
        validateBasics();
        status = QcStatus.FMEA_OPEN;
        rpn = riskPriorityNumber();
    }

    /**
     * 校验更新数据并计算 RPN。
     *
     * @param originalStatus 更新前状态
     */
    public void validateForUpdate(String originalStatus) {
        validateBasics();
        if (!isValidStatus(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "FMEA 状态不合法");
        }
        if (QcStatus.FMEA_CLOSED.equals(originalStatus) && !QcStatus.FMEA_CLOSED.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_STATE_CONFLICT, "已关闭的 FMEA 不能重新打开");
        }
        if (QcStatus.FMEA_CLOSED.equals(status) && actionPlan == null) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "关闭 FMEA 前必须填写改进措施");
        }
        rpn = riskPriorityNumber();
    }

    /**
     * 计算风险优先数。
     *
     * @return RPN = 严重度 × 频度 × 探测度
     */
    public int riskPriorityNumber() {
        return severity * occurrence * detection;
    }

    /**
     * 基础校验与文本规范化。
     */
    private void validateBasics() {
        if (itemCode == null || itemCode.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "FMEA 物料编码不能为空");
        }
        if (processName == null || processName.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "FMEA 过程/工序不能为空");
        }
        if (failureMode == null || failureMode.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "FMEA 失效模式不能为空");
        }
        validateScore(severity, "严重度 S");
        validateScore(occurrence, "频度 O");
        validateScore(detection, "探测度 D");
        itemCode = itemCode.trim();
        itemName = normalize(itemName, ITEM_NAME_MAX_LENGTH, "物料名称");
        processName = normalize(processName, PROCESS_NAME_MAX_LENGTH, "过程/工序");
        failureMode = normalize(failureMode, FAILURE_MODE_MAX_LENGTH, "失效模式");
        failureEffect = normalize(failureEffect, ANALYSIS_MAX_LENGTH, "失效影响");
        failureCause = normalize(failureCause, ANALYSIS_MAX_LENGTH, "失效原因");
        actionPlan = normalize(actionPlan, ACTION_MAX_LENGTH, "改进措施");
        responsible = normalize(responsible, RESPONSIBLE_MAX_LENGTH, "责任人");
        remark = normalize(remark, REMARK_MAX_LENGTH, "备注");
        if (status == null) {
            status = QcStatus.FMEA_OPEN;
        }
    }

    /**
     * 校验评分处于 1–10。
     *
     * @param score 评分
     * @param label 字段名称
     */
    private void validateScore(Integer score, String label) {
        if (score == null || score < SCORE_MIN || score > SCORE_MAX) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, label + "必须为 1-10 的整数");
        }
    }

    /**
     * 判断状态取值是否合法。
     *
     * @return 合法返回 true
     */
    private boolean isValidStatus(String value) {
        return QcStatus.FMEA_OPEN.equals(value)
                || QcStatus.FMEA_IN_PROGRESS.equals(value)
                || QcStatus.FMEA_CLOSED.equals(value);
    }

    /**
     * 规范化文本：去空格，空串转 null，并校验长度。
     *
     * @param value 原始文本
     * @param maxLength 最大长度
     * @param label 字段名称
     * @return 规范化后的文本
     */
    private String normalize(String value, int maxLength, String label) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String trimmed = value.trim();
        if (trimmed.length() > maxLength) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID,
                    label + "长度不能超过 " + maxLength + " 个字符");
        }
        return trimmed;
    }
}

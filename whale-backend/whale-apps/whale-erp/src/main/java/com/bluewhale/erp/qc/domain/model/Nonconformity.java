package com.bluewhale.erp.qc.domain.model;

import com.bluewhale.erp.common.Amounts;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.common.Quantities;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * 不合格品处理单聚合。
 *
 * <p>不变量：缺陷描述必填；处置方式必填且只能为返工/让步/报废/退货；
 * 只有待处置单可处置；只有已处置单可关闭；关闭前必须填写根本原因与纠正措施；
 * 处置产生费用时登记质量成本。</p>
 *
 * @author BlueWhale
 */
@Data
public class Nonconformity {

    /** 根本原因最大长度 */
    private static final int ROOT_CAUSE_MAX_LENGTH = 500;

    /** 责任部门/责任人最大长度 */
    private static final int RESPONSIBILITY_MAX_LENGTH = 128;

    /** 纠正措施最大长度 */
    private static final int CORRECTIVE_ACTION_MAX_LENGTH = 500;

    /** 预防措施最大长度 */
    private static final int PREVENTIVE_ACTION_MAX_LENGTH = 500;

    /** 关闭申请人/审批人最大长度 */
    private static final int CLOSE_OPERATOR_MAX_LENGTH = 64;

    /** 审批意见最大长度 */
    private static final int APPROVAL_REMARK_MAX_LENGTH = 255;

    /** 备注最大长度 */
    private static final int REMARK_MAX_LENGTH = 255;

    /** 主键 */
    private Long id;

    /** 不合格品单号 */
    private String ncrNo;

    /** 来源类型：INSPECTION / MANUAL */
    private String sourceType;

    /** 来源单据号 */
    private String sourceNo;

    /** 物料主键 */
    private Long itemId;

    /** 物料名称快照 */
    private String itemName;

    /** 批次号 */
    private String lotNo;

    /** 不合格数量 */
    private BigDecimal quantity;

    /** 缺陷描述 */
    private String defectDesc;

    /** 处置方式：REWORK / CONCESSION / SCRAP / RETURN */
    private String disposition;

    /** 状态：OPEN / DISPOSED / CLOSED */
    private String status;

    /** 质量成本金额 */
    private BigDecimal costAmount;

    /** 处置日期 */
    private LocalDate disposeDate;

    /** 关闭日期 */
    private LocalDate closeDate;

    /** 备注 */
    private String remark;

    /** 根本原因（8D 原因分析） */
    private String rootCause;

    /** 责任部门/责任人 */
    private String responsibility;

    /** 纠正措施（CAPA） */
    private String correctiveAction;

    /** 预防措施（CAPA） */
    private String preventiveAction;

    /** 关闭申请人 */
    private String closeRequestBy;

    /** 关闭申请时间 */
    private LocalDateTime closeRequestTime;

    /** 关闭审批状态：NONE / PENDING / APPROVED / REJECTED */
    private String closeApprovalStatus;

    /** 关闭审批人 */
    private String closeApprovalBy;

    /** 关闭审批意见 */
    private String closeApprovalRemark;

    /** 关闭审批时间 */
    private LocalDateTime closeApprovalTime;

    /**
     * 校验建单数据。
     */
    public void validateForCreate() {
        if (sourceNo == null || sourceNo.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "不合格品来源单据号不能为空");
        }
        if (itemName == null || itemName.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "不合格品物料不能为空");
        }
        if (defectDesc == null || defectDesc.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "缺陷描述不能为空");
        }
        quantity = Quantities.nonNegative(quantity, "不合格数量");
        costAmount = Amounts.nonNegative(costAmount, "质量成本");
        if (status == null) {
            status = QcStatus.NCR_OPEN;
        }
        if (closeApprovalStatus == null) {
            closeApprovalStatus = QcStatus.APPROVAL_NONE;
        }
    }

    /**
     * 处置不合格品：登记处置方式、质量成本与 8D 原因分析。
     *
     * @param targetDisposition 处置方式
     * @param date 处置日期
     * @param cost 质量成本金额
     * @param note 备注
     * @param analysis 8D 原因分析与 CAPA，可为空
     */
    public void dispose(String targetDisposition, LocalDate date, BigDecimal cost, String note,
                        Analysis analysis) {
        if (!QcStatus.NCR_OPEN.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_STATE_CONFLICT, "只有待处置的不合格品单可以处置");
        }
        if (!isValidDisposition(targetDisposition)) {
            throw ErpErrorCode.exception(ErpErrorCode.NCR_DISPOSITION_REQUIRED);
        }
        if (date == null) {
            throw ErpErrorCode.exception(ErpErrorCode.DOC_DATE_INVALID, "处置日期不能为空");
        }
        if (analysis != null) {
            rootCause = normalize(analysis.rootCause(), ROOT_CAUSE_MAX_LENGTH, "根本原因");
            responsibility = normalize(analysis.responsibility(), RESPONSIBILITY_MAX_LENGTH, "责任部门");
            correctiveAction = normalize(analysis.correctiveAction(), CORRECTIVE_ACTION_MAX_LENGTH, "纠正措施");
            preventiveAction = normalize(analysis.preventiveAction(), PREVENTIVE_ACTION_MAX_LENGTH, "预防措施");
        }
        disposition = targetDisposition;
        disposeDate = date;
        costAmount = Amounts.nonNegative(cost, "质量成本");
        if (note != null) {
            remark = note;
        }
        status = QcStatus.NCR_DISPOSED;
    }

    /**
     * 关闭不合格品单：关闭前必须完成原因分析与纠正措施。
     *
     * @param date 关闭日期
     * @param note 备注
     */
    public void close(LocalDate date, String note) {
        if (!QcStatus.NCR_DISPOSED.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_STATE_CONFLICT, "只有已处置的不合格品单可以关闭");
        }
        if (rootCause == null || correctiveAction == null) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "关闭前必须填写根本原因与纠正措施");
        }
        if (date == null) {
            throw ErpErrorCode.exception(ErpErrorCode.DOC_DATE_INVALID, "关闭日期不能为空");
        }
        closeDate = date;
        if (note != null) {
            remark = note;
        }
        status = QcStatus.NCR_CLOSED;
    }

    /**
     * 提交关闭审批：已处置且完成原因分析后进入待审批。
     *
     * @param requestBy 关闭申请人
     * @param note 备注
     * @param time 申请时间
     */
    public void requestClose(String requestBy, String note, LocalDateTime time) {
        if (!QcStatus.NCR_DISPOSED.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_STATE_CONFLICT,
                    "只有已处置的不合格品单可以提交关闭审批");
        }
        if (rootCause == null || correctiveAction == null) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID,
                    "提交关闭审批前必须填写根本原因与纠正措施");
        }
        if (time == null) {
            throw ErpErrorCode.exception(ErpErrorCode.DOC_DATE_INVALID, "关闭申请时间不能为空");
        }
        closeRequestBy = normalize(requestBy, CLOSE_OPERATOR_MAX_LENGTH, "关闭申请人");
        closeRequestTime = time;
        closeApprovalStatus = QcStatus.APPROVAL_PENDING;
        if (note != null) {
            remark = normalize(note, REMARK_MAX_LENGTH, "备注");
        }
        status = QcStatus.NCR_CLOSE_PENDING;
    }

    /**
     * 审批通过关闭申请：单据关闭并记录审批信息。
     *
     * @param approver 审批人
     * @param note 审批意见
     * @param time 审批时间
     * @param date 关闭日期
     */
    public void approveClose(String approver, String note, LocalDateTime time, LocalDate date) {
        if (!QcStatus.NCR_CLOSE_PENDING.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_STATE_CONFLICT, "只有待审批的不合格品单可以审批");
        }
        if (time == null || date == null) {
            throw ErpErrorCode.exception(ErpErrorCode.DOC_DATE_INVALID, "审批时间与关闭日期不能为空");
        }
        closeApprovalBy = normalize(approver, CLOSE_OPERATOR_MAX_LENGTH, "关闭审批人");
        closeApprovalTime = time;
        closeApprovalRemark = normalize(note, APPROVAL_REMARK_MAX_LENGTH, "审批意见");
        closeApprovalStatus = QcStatus.APPROVAL_APPROVED;
        closeDate = date;
        status = QcStatus.NCR_CLOSED;
    }

    /**
     * 驳回关闭申请：单据回到已处置状态，可修改后重新提交。
     *
     * @param approver 审批人
     * @param note 审批意见
     * @param time 审批时间
     */
    public void rejectClose(String approver, String note, LocalDateTime time) {
        if (!QcStatus.NCR_CLOSE_PENDING.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_STATE_CONFLICT, "只有待审批的不合格品单可以审批");
        }
        if (time == null) {
            throw ErpErrorCode.exception(ErpErrorCode.DOC_DATE_INVALID, "审批时间不能为空");
        }
        closeApprovalBy = normalize(approver, CLOSE_OPERATOR_MAX_LENGTH, "关闭审批人");
        closeApprovalTime = time;
        closeApprovalRemark = normalize(note, APPROVAL_REMARK_MAX_LENGTH, "审批意见");
        closeApprovalStatus = QcStatus.APPROVAL_REJECTED;
        status = QcStatus.NCR_DISPOSED;
    }

    /**
     * 处置方式对应的质量成本类型。
     *
     * @return 报废返回 SCRAP，其余处置按返工成本归集
     */
    public String costType() {
        return QcStatus.DISPOSITION_SCRAP.equals(disposition) ? QcStatus.COST_SCRAP : QcStatus.COST_REWORK;
    }

    /**
     * 判断是否需要登记质量成本。
     *
     * @return 处置产生费用返回 true
     */
    public boolean costRequired() {
        return costAmount != null && costAmount.signum() > 0;
    }

    /**
     * 校验处置方式取值。
     *
     * @param value 处置方式
     * @return 合法返回 true
     */
    private boolean isValidDisposition(String value) {
        return QcStatus.DISPOSITION_REWORK.equals(value)
                || QcStatus.DISPOSITION_CONCESSION.equals(value)
                || QcStatus.DISPOSITION_SCRAP.equals(value)
                || QcStatus.DISPOSITION_RETURN.equals(value);
    }

    /**
     * 规范化分析文本：去空格，空串转 null，并校验长度。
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

    /**
     * 8D 原因分析与 CAPA 入参。
     *
     * @param rootCause 根本原因
     * @param responsibility 责任部门/责任人
     * @param correctiveAction 纠正措施
     * @param preventiveAction 预防措施
     */
    public record Analysis(String rootCause, String responsibility, String correctiveAction,
                           String preventiveAction) {
    }
}

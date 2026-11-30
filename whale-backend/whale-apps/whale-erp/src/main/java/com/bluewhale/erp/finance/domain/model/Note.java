package com.bluewhale.erp.finance.domain.model;

import com.bluewhale.erp.common.Amounts;
import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;

/**
 * 票据台账（应收 / 应付票据）。
 *
 * <p>不变量：票号、往来方名称、承兑行非空；票据类型仅应收/应付；票面金额大于 0 且最多两位小数；
 * 到期日不得早于出票日；新建即为持有态，仅持有态允许背书、贴现或兑付。</p>
 *
 * @author BlueWhale
 */
@Data
public class Note {

    /** 主键 */
    private Long id;

    /** 票据号码 */
    private String noteNo;

    /** 票据类型：RECEIVABLE 应收 / PAYABLE 应付 */
    private String noteType;

    /** 往来方名称 */
    private String counterpartyName;

    /** 承兑行 */
    private String bankName;

    /** 票面金额 */
    private BigDecimal faceAmount;

    /** 出票日 */
    private LocalDate issueDate;

    /** 到期日 */
    private LocalDate dueDate;

    /** 状态：HOLDING / ENDORSED / DISCOUNTED / SETTLED */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 新建票据，初始为持有状态。
     *
     * @param noteNo           票据号码
     * @param noteType         票据类型 RECEIVABLE / PAYABLE
     * @param counterpartyName 往来方名称
     * @param bankName         承兑行
     * @param faceAmount       票面金额
     * @param issueDate        出票日
     * @param dueDate          到期日
     * @param remark           备注
     * @return 票据
     */
    public static Note create(String noteNo, String noteType, String counterpartyName, String bankName,
                              BigDecimal faceAmount, LocalDate issueDate, LocalDate dueDate, String remark) {
        Note note = new Note();
        note.setNoteNo(requireText(noteNo, "票据号码"));
        note.setNoteType(normalizeType(noteType));
        note.setCounterpartyName(requireText(counterpartyName, "往来方名称"));
        note.setBankName(requireText(bankName, "承兑行"));
        note.setFaceAmount(normalizeAmount(faceAmount));
        note.setIssueDate(requireDate(issueDate, "出票日"));
        note.setDueDate(requireDate(dueDate, "到期日"));
        if (note.getDueDate().isBefore(note.getIssueDate())) {
            throw ErpErrorCode.exception(ErpErrorCode.NOTE_INVALID, "到期日不得早于出票日");
        }
        note.setStatus(FinanceStatus.NOTE_HOLDING);
        note.setRemark(remark);
        return note;
    }

    /**
     * 背书转让，仅持有态可操作。
     */
    public void endorse() {
        changeStatus(FinanceStatus.NOTE_ENDORSED);
    }

    /**
     * 贴现，仅持有态可操作。
     */
    public void discount() {
        changeStatus(FinanceStatus.NOTE_DISCOUNTED);
    }

    /**
     * 兑付，仅持有态可操作。
     */
    public void settle() {
        changeStatus(FinanceStatus.NOTE_SETTLED);
    }

    /**
     * 状态流转：仅持有态允许流转到目标状态。
     *
     * @param targetStatus 目标状态
     */
    private void changeStatus(String targetStatus) {
        if (!FinanceStatus.NOTE_HOLDING.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.NOTE_STATE_CONFLICT);
        }
        setStatus(targetStatus);
    }

    /**
     * 规范化并校验票据类型。
     *
     * @param noteType 票据类型
     * @return 票据类型
     */
    private static String normalizeType(String noteType) {
        if (!FinanceStatus.NOTE_TYPE_RECEIVABLE.equals(noteType)
                && !FinanceStatus.NOTE_TYPE_PAYABLE.equals(noteType)) {
            throw ErpErrorCode.exception(ErpErrorCode.NOTE_INVALID, "票据类型仅支持 RECEIVABLE / PAYABLE");
        }
        return noteType;
    }

    /**
     * 校验文本非空。
     *
     * @param value 文本
     * @param field 字段名
     * @return 去空格后的文本
     */
    private static String requireText(String value, String field) {
        if (value == null || value.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.NOTE_INVALID, field + "不能为空");
        }
        return value.trim();
    }

    /**
     * 校验日期非空。
     *
     * @param value 日期
     * @param field 字段名
     * @return 日期
     */
    private static LocalDate requireDate(LocalDate value, String field) {
        if (value == null) {
            throw ErpErrorCode.exception(ErpErrorCode.NOTE_INVALID, field + "不能为空");
        }
        return value;
    }

    /**
     * 规范化金额：正数、两位小数。
     *
     * @param amount 金额
     * @return 金额
     */
    private static BigDecimal normalizeAmount(BigDecimal amount) {
        return Amounts.requirePositive(amount, "票面金额").setScale(Amounts.SCALE, RoundingMode.HALF_UP);
    }
}

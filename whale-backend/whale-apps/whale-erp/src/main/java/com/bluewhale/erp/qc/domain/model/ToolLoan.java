package com.bluewhale.erp.qc.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.time.LocalDate;

/**
 * 量具借还记录聚合。
 *
 * <p>不变量：量具编号与借用人必填；借出日期必填；预计归还日期不得早于借出日期；
 * 已归还记录不可重复归还；归还日期不得早于借出日期。同量具同一时间只允许一条未归还记录，
 * 由应用层在借出前校验。</p>
 *
 * @author BlueWhale
 */
@Data
public class ToolLoan {

    /** 主键 */
    private Long id;

    /** 借还单号 */
    private String loanNo;

    /** 量具编号 */
    private String toolNo;

    /** 借用人 */
    private String borrower;

    /** 借出日期 */
    private LocalDate loanDate;

    /** 预计归还日期 */
    private LocalDate expectedReturnDate;

    /** 实际归还日期 */
    private LocalDate actualReturnDate;

    /** 借还状态：LOANED / RETURNED */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 校验借出登记数据并初始化为未归还。
     */
    public void validateForCreate() {
        if (toolNo == null || toolNo.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "量具编号不能为空");
        }
        if (borrower == null || borrower.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "借用人不能为空");
        }
        if (loanDate == null) {
            throw ErpErrorCode.exception(ErpErrorCode.DOC_DATE_INVALID, "借出日期不能为空");
        }
        if (expectedReturnDate != null && expectedReturnDate.isBefore(loanDate)) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "预计归还日期不能早于借出日期");
        }
        status = QcStatus.LOAN_LOANED;
        actualReturnDate = null;
    }

    /**
     * 登记归还。
     *
     * @param date 归还日期
     */
    public void returnedOn(LocalDate date) {
        if (QcStatus.LOAN_RETURNED.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_STATE_CONFLICT, "量具已归还，不能重复归还");
        }
        if (date == null) {
            throw ErpErrorCode.exception(ErpErrorCode.DOC_DATE_INVALID, "归还日期不能为空");
        }
        if (date.isBefore(loanDate)) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "归还日期不能早于借出日期");
        }
        actualReturnDate = date;
        status = QcStatus.LOAN_RETURNED;
    }

    /**
     * 是否仍处于未归还状态。
     *
     * @return 未归还返回 true
     */
    public boolean loaned() {
        return QcStatus.LOAN_LOANED.equals(status);
    }
}

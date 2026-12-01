package com.bluewhale.erp.qc.application.view;

import com.bluewhale.erp.qc.domain.model.ToolLoan;
import lombok.Data;

import java.time.LocalDate;

/**
 * 量具借还记录视图。
 *
 * @author BlueWhale
 */
@Data
public class ToolLoanView {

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

    /** 借还状态 */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param loan 借还记录
     * @return 视图
     */
    public static ToolLoanView of(ToolLoan loan) {
        ToolLoanView view = new ToolLoanView();
        view.setId(loan.getId());
        view.setLoanNo(loan.getLoanNo());
        view.setToolNo(loan.getToolNo());
        view.setBorrower(loan.getBorrower());
        view.setLoanDate(loan.getLoanDate());
        view.setExpectedReturnDate(loan.getExpectedReturnDate());
        view.setActualReturnDate(loan.getActualReturnDate());
        view.setStatus(loan.getStatus());
        view.setRemark(loan.getRemark());
        return view;
    }
}

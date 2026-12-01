package com.bluewhale.erp.qc.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link ToolLoan} 量具借还规则单元测试。
 *
 * @author BlueWhale
 */
class ToolLoanTest {

    @Test
    @DisplayName("借出登记默认置为未归还")
    void shouldCreateAsLoaned() {
        ToolLoan loan = loan();

        loan.validateForCreate();

        assertEquals(QcStatus.LOAN_LOANED, loan.getStatus());
        assertNull(loan.getActualReturnDate());
    }

    @Test
    @DisplayName("借用人缺失拒绝借出")
    void shouldRejectMissingBorrower() {
        ToolLoan loan = loan();
        loan.setBorrower(" ");

        BizException exception = assertThrows(BizException.class, loan::validateForCreate);

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("预计归还日期早于借出日期拒绝借出")
    void shouldRejectExpectedReturnBeforeLoanDate() {
        ToolLoan loan = loan();
        loan.setExpectedReturnDate(LocalDate.of(2026, 11, 30));

        BizException exception = assertThrows(BizException.class, loan::validateForCreate);

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("归还登记写入实际归还日并置为已归还")
    void shouldReturnLoan() {
        ToolLoan loan = loan();
        loan.validateForCreate();

        loan.returnedOn(LocalDate.of(2026, 12, 5));

        assertEquals(QcStatus.LOAN_RETURNED, loan.getStatus());
        assertEquals(LocalDate.of(2026, 12, 5), loan.getActualReturnDate());
    }

    @Test
    @DisplayName("已归还记录不可重复归还")
    void shouldRejectSecondReturn() {
        ToolLoan loan = loan();
        loan.validateForCreate();
        loan.returnedOn(LocalDate.of(2026, 12, 5));

        BizException exception = assertThrows(BizException.class,
                () -> loan.returnedOn(LocalDate.of(2026, 12, 6)));

        assertEquals(ErpErrorCode.QC_STATE_CONFLICT, exception.getCode());
    }

    @Test
    @DisplayName("归还日期早于借出日期拒绝")
    void shouldRejectReturnBeforeLoanDate() {
        ToolLoan loan = loan();
        loan.validateForCreate();

        BizException exception = assertThrows(BizException.class,
                () -> loan.returnedOn(LocalDate.of(2026, 11, 30)));

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    /**
     * 构造借还记录。
     *
     * @return 借还记录
     */
    private ToolLoan loan() {
        ToolLoan loan = new ToolLoan();
        loan.setLoanNo("QCLN-202612-0001");
        loan.setToolNo("T001");
        loan.setBorrower("张三");
        loan.setLoanDate(LocalDate.of(2026, 12, 1));
        return loan;
    }
}

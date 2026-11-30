package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link SpecialDeduction} 领域规则单元测试。
 *
 * @author BlueWhale
 */
class SpecialDeductionTest {

    @Test
    @DisplayName("新建扣除默认启用并规整员工编号与金额")
    void shouldCreateEnabled() {
        SpecialDeduction deduction = SpecialDeduction.create(" E001 ", "CHILDREN_EDUCATION",
                new BigDecimal("1000"), "子女教育");

        assertEquals("E001", deduction.getEmployeeNo());
        assertEquals(HrStatus.DEDUCTION_ENABLED, deduction.getStatus());
        assertEquals(0, deduction.getMonthlyAmount().compareTo(new BigDecimal("1000.00")));
        assertTrue(deduction.enabled());
    }

    @Test
    @DisplayName("员工编号为空拒绝")
    void shouldRejectBlankEmployee() {
        BizException exception = assertThrows(BizException.class,
                () -> SpecialDeduction.create(" ", "CHILDREN_EDUCATION", BigDecimal.ONE, null));

        assertEquals(ErpErrorCode.HR_PAYROLL_DEDUCTION_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("扣除类型非法拒绝")
    void shouldRejectUnknownType() {
        BizException exception = assertThrows(BizException.class,
                () -> SpecialDeduction.create("E001", "UNKNOWN", BigDecimal.ONE, null));

        assertEquals(ErpErrorCode.HR_PAYROLL_DEDUCTION_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("月扣除金额为负拒绝")
    void shouldRejectNegativeAmount() {
        BizException exception = assertThrows(BizException.class,
                () -> SpecialDeduction.create("E001", "HOUSING_RENT", new BigDecimal("-1"), null));

        assertEquals(ErpErrorCode.HR_PAYROLL_DEDUCTION_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("启停状态非法拒绝，合法切换生效")
    void shouldChangeStatus() {
        SpecialDeduction deduction = SpecialDeduction.create("E001", "ELDERLY_CARE",
                new BigDecimal("2000"), null);

        BizException exception = assertThrows(BizException.class, () -> deduction.changeStatus("ON"));
        assertEquals(ErpErrorCode.HR_PAYROLL_DEDUCTION_INVALID, exception.getCode());

        deduction.changeStatus(HrStatus.DEDUCTION_DISABLED);
        assertEquals(HrStatus.DEDUCTION_DISABLED, deduction.getStatus());
        assertFalse(deduction.enabled());
    }
}

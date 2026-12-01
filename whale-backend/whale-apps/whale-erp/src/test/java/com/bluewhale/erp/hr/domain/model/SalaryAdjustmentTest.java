package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link SalaryAdjustment} 绩效联动调薪规则单元测试。
 *
 * @author BlueWhale
 */
class SalaryAdjustmentTest {

    /** 生效日期 */
    private static final LocalDate EFFECTIVE_DATE = LocalDate.of(2026, 1, 1);

    @Test
    @DisplayName("按正比例涨薪：调薪金额与调薪后基本工资正确")
    void shouldCreateWithRaise() {
        SalaryAdjustment adjustment = SalaryAdjustment.create("E001", "张三", 5L, "PC-2026-0001", 2026, "A",
                new BigDecimal("10000"), new BigDecimal("0.10"), EFFECTIVE_DATE, "年度调薪");

        assertEquals(HrStatus.ADJUST_DRAFT, adjustment.getStatus());
        assertEquals(0, adjustment.getCurrentBaseSalary().compareTo(new BigDecimal("10000.00")));
        assertEquals(0, adjustment.getAdjustAmount().compareTo(new BigDecimal("1000.00")));
        assertEquals(0, adjustment.getNewBaseSalary().compareTo(new BigDecimal("11000.00")));
    }

    @Test
    @DisplayName("按负比例降薪：调薪金额为负且调薪后基本工资减少")
    void shouldCreateWithCut() {
        SalaryAdjustment adjustment = SalaryAdjustment.create("E001", "张三", 5L, "PC-2026-0001", 2026, "D",
                new BigDecimal("10000"), new BigDecimal("-0.05"), EFFECTIVE_DATE, null);

        assertEquals(0, adjustment.getAdjustAmount().compareTo(new BigDecimal("-500.00")));
        assertEquals(0, adjustment.getNewBaseSalary().compareTo(new BigDecimal("9500.00")));
    }

    @Test
    @DisplayName("调薪后基本工资为负拒绝建单")
    void shouldRejectNegativeNewSalary() {
        BizException exception = assertThrows(BizException.class,
                () -> SalaryAdjustment.create("E001", "张三", 5L, "PC-2026-0001", 2026, "D",
                        new BigDecimal("1000"), new BigDecimal("-2"), EFFECTIVE_DATE, null));
        assertEquals(ErpErrorCode.SALARY_ADJUST_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("员工编号为空、年度越界或生效日期为空拒绝")
    void shouldRejectInvalidBaseFields() {
        assertEquals(ErpErrorCode.SALARY_ADJUST_INVALID, assertThrows(BizException.class,
                () -> SalaryAdjustment.create(" ", "张三", 5L, "PC-2026-0001", 2026, "A",
                        BigDecimal.TEN, new BigDecimal("0.1"), EFFECTIVE_DATE, null)).getCode());
        assertEquals(ErpErrorCode.SALARY_ADJUST_INVALID, assertThrows(BizException.class,
                () -> SalaryAdjustment.create("E001", "张三", 5L, "PC-2026-0001", 1999, "A",
                        BigDecimal.TEN, new BigDecimal("0.1"), EFFECTIVE_DATE, null)).getCode());
        assertEquals(ErpErrorCode.SALARY_ADJUST_INVALID, assertThrows(BizException.class,
                () -> SalaryAdjustment.create("E001", "张三", 5L, "PC-2026-0001", 2026, "A",
                        BigDecimal.TEN, new BigDecimal("0.1"), null, null)).getCode());
    }

    @Test
    @DisplayName("只有草稿可以生效，生效后不可重复生效")
    void shouldEffectiveOnlyOnce() {
        SalaryAdjustment adjustment = SalaryAdjustment.create("E001", "张三", 5L, "PC-2026-0001", 2026, "A",
                new BigDecimal("10000"), new BigDecimal("0.10"), EFFECTIVE_DATE, null);

        adjustment.effective();
        assertEquals(HrStatus.ADJUST_EFFECTIVE, adjustment.getStatus());
        assertEquals(ErpErrorCode.HR_STATE_CONFLICT, assertThrows(BizException.class,
                adjustment::effective).getCode());
    }

    @Test
    @DisplayName("草稿可以取消，已生效不可取消")
    void shouldCancelOnlyDraft() {
        SalaryAdjustment draft = SalaryAdjustment.create("E001", "张三", 5L, "PC-2026-0001", 2026, "A",
                new BigDecimal("10000"), new BigDecimal("0.10"), EFFECTIVE_DATE, null);
        draft.cancel();
        assertEquals(HrStatus.ADJUST_CANCELLED, draft.getStatus());

        SalaryAdjustment effective = SalaryAdjustment.create("E002", "李四", 5L, "PC-2026-0001", 2026, "B",
                new BigDecimal("10000"), new BigDecimal("0.05"), EFFECTIVE_DATE, null);
        effective.effective();
        assertEquals(ErpErrorCode.HR_STATE_CONFLICT, assertThrows(BizException.class,
                effective::cancel).getCode());
    }
}

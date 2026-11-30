package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link AnnualBonus} 全年一次性奖金规则单元测试。
 *
 * @author BlueWhale
 */
class AnnualBonusTest {

    @Test
    @DisplayName("建档即按单独计税计算个税与实发")
    void shouldCreateWithTax() {
        AnnualBonus bonus = AnnualBonus.create("E001", "张三", 2026, new BigDecimal("120000"), "年度奖金");

        assertEquals(HrStatus.BONUS_DRAFT, bonus.getStatus());
        assertEquals(0, bonus.getAmount().compareTo(new BigDecimal("120000.00")));
        assertEquals(0, bonus.getTax().compareTo(new BigDecimal("11790.00")));
        assertEquals(0, bonus.getNetAmount().compareTo(new BigDecimal("108210.00")));
    }

    @Test
    @DisplayName("奖金 ÷ 12 落入高一档时整体适用高税率（临界点）")
    void shouldApplyMonthlyBracket() {
        assertEquals(0, AnnualBonus.bonusTax(new BigDecimal("36000")).compareTo(new BigDecimal("1080.00")));
        assertEquals(0, AnnualBonus.bonusTax(new BigDecimal("36001")).compareTo(new BigDecimal("3390.10")));
    }

    @Test
    @DisplayName("奖金金额为空、为零或为负拒绝")
    void shouldRejectInvalidAmount() {
        BizException exception = assertThrows(BizException.class,
                () -> AnnualBonus.create("E001", "张三", 2026, new BigDecimal("-1"), null));
        assertEquals(ErpErrorCode.BONUS_INVALID, exception.getCode());

        assertThrows(BizException.class,
                () -> AnnualBonus.create("E001", "张三", 2026, null, null));
    }

    @Test
    @DisplayName("员工编号为空或奖金年度越界拒绝")
    void shouldRejectInvalidEmployeeOrYear() {
        assertEquals(ErpErrorCode.BONUS_INVALID, assertThrows(BizException.class,
                () -> AnnualBonus.create(" ", "张三", 2026, BigDecimal.TEN, null)).getCode());
        assertEquals(ErpErrorCode.BONUS_INVALID, assertThrows(BizException.class,
                () -> AnnualBonus.create("E001", "张三", 1999, BigDecimal.TEN, null)).getCode());
    }

    @Test
    @DisplayName("只有已计税年终奖可以发放，发放后不可重复发放")
    void shouldPayOnlyOnce() {
        AnnualBonus bonus = AnnualBonus.create("E001", "张三", 2026, new BigDecimal("120000"), null);

        bonus.pay();
        assertEquals(HrStatus.BONUS_PAID, bonus.getStatus());
        assertEquals(ErpErrorCode.HR_STATE_CONFLICT, assertThrows(BizException.class, bonus::pay).getCode());
    }

    @Test
    @DisplayName("已计税年终奖可以取消，已发放禁止取消")
    void shouldCancelOnlyDraft() {
        AnnualBonus draft = AnnualBonus.create("E001", "张三", 2026, new BigDecimal("120000"), null);
        draft.cancel();
        assertEquals(HrStatus.BONUS_CANCELLED, draft.getStatus());

        AnnualBonus paid = AnnualBonus.create("E002", "李四", 2026, new BigDecimal("120000"), null);
        paid.pay();
        assertEquals(ErpErrorCode.HR_STATE_CONFLICT, assertThrows(BizException.class, paid::cancel).getCode());
    }
}

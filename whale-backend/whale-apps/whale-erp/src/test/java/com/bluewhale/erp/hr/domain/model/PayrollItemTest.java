package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link PayrollItem} 领域规则单元测试。
 *
 * @author BlueWhale
 */
class PayrollItemTest {

    @Test
    @DisplayName("新建薪资项：编码转大写、默认启用、金额保留两位")
    void shouldCreateEnabled() {
        PayrollItem item = PayrollItem.create("meal_allowance", "餐补", HrStatus.ITEM_EARNING,
                new BigDecimal("500"), "按月发放");

        assertEquals("MEAL_ALLOWANCE", item.getItemCode());
        assertEquals(HrStatus.PAYROLL_ITEM_ENABLED, item.getStatus());
        assertEquals(0, item.getAmount().compareTo(new BigDecimal("500.00")));
        assertTrue(item.enabled());
    }

    @Test
    @DisplayName("编码格式非法拒绝")
    void shouldRejectInvalidCode() {
        assertEquals(ErpErrorCode.PAYROLL_ITEM_INVALID, assertThrows(BizException.class,
                () -> PayrollItem.create("1AB", "餐补", HrStatus.ITEM_EARNING, BigDecimal.ONE, null)).getCode());
        assertEquals(ErpErrorCode.PAYROLL_ITEM_INVALID, assertThrows(BizException.class,
                () -> PayrollItem.create("A", "餐补", HrStatus.ITEM_EARNING, BigDecimal.ONE, null)).getCode());
        assertEquals(ErpErrorCode.PAYROLL_ITEM_INVALID, assertThrows(BizException.class,
                () -> PayrollItem.create("A-B", "餐补", HrStatus.ITEM_EARNING, BigDecimal.ONE, null)).getCode());
    }

    @Test
    @DisplayName("名称为空、类型非法或金额为负拒绝")
    void shouldRejectInvalidFields() {
        assertEquals(ErpErrorCode.PAYROLL_ITEM_INVALID, assertThrows(BizException.class,
                () -> PayrollItem.create("MEAL", " ", HrStatus.ITEM_EARNING, BigDecimal.ONE, null)).getCode());
        assertEquals(ErpErrorCode.PAYROLL_ITEM_INVALID, assertThrows(BizException.class,
                () -> PayrollItem.create("MEAL", "餐补", "BONUS", BigDecimal.ONE, null)).getCode());
        assertEquals(ErpErrorCode.PAYROLL_ITEM_INVALID, assertThrows(BizException.class,
                () -> PayrollItem.create("MEAL", "餐补", HrStatus.ITEM_EARNING, new BigDecimal("-1"), null)).getCode());
    }

    @Test
    @DisplayName("启停状态非法拒绝，合法切换生效")
    void shouldChangeStatus() {
        PayrollItem item = PayrollItem.create("MEAL", "餐补", HrStatus.ITEM_EARNING, BigDecimal.ONE, null);

        assertEquals(ErpErrorCode.PAYROLL_ITEM_INVALID, assertThrows(BizException.class,
                () -> item.changeStatus("ON")).getCode());
        item.changeStatus(HrStatus.PAYROLL_ITEM_DISABLED);
        assertEquals(HrStatus.PAYROLL_ITEM_DISABLED, item.getStatus());
        assertTrue(!item.enabled());
    }
}

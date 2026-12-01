package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link AnnualSettlement} 年度汇算规则单元测试。
 *
 * @author BlueWhale
 */
class AnnualSettlementTest {

    @Test
    @DisplayName("综合所得年度税率分档计算正确")
    void shouldComputeAnnualTaxByBracket() {
        assertEquals(0, AnnualSettlement.annualTax(BigDecimal.ZERO).compareTo(new BigDecimal("0.00")));
        assertEquals(0, AnnualSettlement.annualTax(new BigDecimal("36000")).compareTo(new BigDecimal("1080.00")));
        assertEquals(0, AnnualSettlement.annualTax(new BigDecimal("36001")).compareTo(new BigDecimal("1080.10")));
        assertEquals(0, AnnualSettlement.annualTax(new BigDecimal("144000")).compareTo(new BigDecimal("11880.00")));
        assertEquals(0, AnnualSettlement.annualTax(new BigDecimal("300000")).compareTo(new BigDecimal("43080.00")));
    }

    @Test
    @DisplayName("应补税额计算：年度税额大于已预扣")
    void shouldComputeSupplement() {
        AnnualSettlement settlement = AnnualSettlement.create("E001", "张三", 2026,
                new BigDecimal("240000"), new BigDecimal("24000"), new BigDecimal("12000"),
                new BigDecimal("12000"), new BigDecimal("10000"), new BigDecimal("60000"), "年度汇算");

        assertEquals(HrStatus.SETTLE_DRAFT, settlement.getStatus());
        assertEquals(0, settlement.getAnnualTaxable().compareTo(new BigDecimal("132000.00")));
        assertEquals(0, settlement.getAnnualTax().compareTo(new BigDecimal("10680.00")));
        assertEquals(0, settlement.getSettleAmount().compareTo(new BigDecimal("680.00")));
    }

    @Test
    @DisplayName("应退税额计算：年度税额小于已预扣")
    void shouldComputeRefund() {
        AnnualSettlement settlement = AnnualSettlement.create("E001", "张三", 2026,
                new BigDecimal("240000"), new BigDecimal("24000"), new BigDecimal("12000"),
                new BigDecimal("12000"), new BigDecimal("20000"), new BigDecimal("60000"), null);

        assertEquals(0, settlement.getSettleAmount().compareTo(new BigDecimal("-9320.00")));
    }

    @Test
    @DisplayName("应纳税所得额不为负，全额可退")
    void shouldFloorTaxableAtZero() {
        AnnualSettlement settlement = AnnualSettlement.create("E001", "张三", 2026,
                new BigDecimal("50000"), BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO,
                new BigDecimal("1000"), new BigDecimal("60000"), null);

        assertEquals(0, settlement.getAnnualTaxable().compareTo(new BigDecimal("0.00")));
        assertEquals(0, settlement.getAnnualTax().compareTo(new BigDecimal("0.00")));
        assertEquals(0, settlement.getSettleAmount().compareTo(new BigDecimal("-1000.00")));
    }

    @Test
    @DisplayName("员工编号为空、年度越界或金额为负拒绝")
    void shouldRejectInvalidInputs() {
        assertEquals(ErpErrorCode.ANNUAL_SETTLE_INVALID, assertThrows(BizException.class,
                () -> AnnualSettlement.create(" ", "张三", 2026, BigDecimal.TEN, BigDecimal.ZERO,
                        BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, new BigDecimal("60000"), null))
                .getCode());
        assertEquals(ErpErrorCode.ANNUAL_SETTLE_INVALID, assertThrows(BizException.class,
                () -> AnnualSettlement.create("E001", "张三", 1999, BigDecimal.TEN, BigDecimal.ZERO,
                        BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, new BigDecimal("60000"), null))
                .getCode());
        assertEquals(ErpErrorCode.ANNUAL_SETTLE_INVALID, assertThrows(BizException.class,
                () -> AnnualSettlement.create("E001", "张三", 2026, new BigDecimal("-1"), BigDecimal.ZERO,
                        BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, new BigDecimal("60000"), null))
                .getCode());
    }

    @Test
    @DisplayName("只有草稿可以确认，确认后不可重复确认")
    void shouldConfirmOnlyDraft() {
        AnnualSettlement settlement = settlement();
        settlement.confirm();
        assertEquals(HrStatus.SETTLE_CONFIRMED, settlement.getStatus());
        assertEquals(ErpErrorCode.HR_STATE_CONFLICT, assertThrows(BizException.class,
                settlement::confirm).getCode());
    }

    @Test
    @DisplayName("草稿可以取消，已确认不可取消")
    void shouldCancelOnlyDraft() {
        AnnualSettlement draft = settlement();
        draft.cancel();
        assertEquals(HrStatus.SETTLE_CANCELLED, draft.getStatus());

        AnnualSettlement confirmed = settlement();
        confirmed.confirm();
        assertEquals(ErpErrorCode.HR_STATE_CONFLICT, assertThrows(BizException.class,
                confirmed::cancel).getCode());
    }

    /**
     * 构造草稿年度汇算。
     *
     * @return 年度汇算
     */
    private AnnualSettlement settlement() {
        return AnnualSettlement.create("E001", "张三", 2026, new BigDecimal("240000"),
                new BigDecimal("24000"), new BigDecimal("12000"), new BigDecimal("12000"),
                new BigDecimal("10000"), new BigDecimal("60000"), null);
    }
}

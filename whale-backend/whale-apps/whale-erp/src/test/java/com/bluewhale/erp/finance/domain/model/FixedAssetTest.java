package com.bluewhale.erp.finance.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link FixedAsset} 领域模型单元测试。
 *
 * @author BlueWhale
 */
class FixedAssetTest {

    @Test
    @DisplayName("直线法：原值 12000、12 个月、无残值，月折旧 1000")
    void shouldComputeMonthlyDepreciation() {
        FixedAsset asset = asset("12000", "0", 12, LocalDate.of(2026, 1, 10));

        assertEquals(0, asset.monthlyDepreciation().compareTo(new BigDecimal("1000")));
        assertEquals(0, asset.depreciationAmount("202601").compareTo(new BigDecimal("1000")));
    }

    @Test
    @DisplayName("残值率 10%、原值 10000、10 个月，月折旧 900")
    void shouldExcludeSalvageFromDepreciation() {
        FixedAsset asset = asset("10000", "0.1", 10, LocalDate.of(2026, 1, 10));

        assertEquals(0, asset.monthlyDepreciation().compareTo(new BigDecimal("900")));
    }

    @Test
    @DisplayName("购入当月起计提，之前期间不计提")
    void shouldSkipBeforeAcquisitionPeriod() {
        FixedAsset asset = asset("1200", "0", 12, LocalDate.of(2026, 11, 10));

        assertEquals(0, asset.depreciationAmount("202610").signum());
        assertTrue(asset.depreciationAmount("202611").signum() > 0);
    }

    @Test
    @DisplayName("尾差：最后一个月按剩余可折旧额封顶，累计不超原值")
    void shouldCapDepreciationAtRemaining() {
        FixedAsset asset = asset("1000", "0", 3, LocalDate.of(2026, 1, 1));
        BigDecimal first = asset.depreciationAmount("202601");
        asset.depreciate(first);
        asset.depreciate(asset.depreciationAmount("202602"));
        BigDecimal last = asset.depreciationAmount("202603");

        assertEquals(0, last.compareTo(new BigDecimal("333.34")));
        asset.depreciate(last);
        assertEquals(0, asset.getAccumulatedDepreciation().compareTo(new BigDecimal("1000")));
        assertEquals(0, asset.getNetBookValue().signum());
        assertEquals(0, asset.depreciationAmount("202604").signum());
    }

    @Test
    @DisplayName("折旧计提不超过可折旧总额")
    void shouldNotDepreciateBeyondDepreciableAmount() {
        FixedAsset asset = asset("1000", "0", 12, LocalDate.of(2026, 1, 1));
        asset.setAccumulatedDepreciation(new BigDecimal("900"));

        asset.depreciate(new BigDecimal("200"));

        assertEquals(0, asset.getAccumulatedDepreciation().compareTo(new BigDecimal("1000")));
        assertEquals(0, asset.getNetBookValue().signum());
    }

    @Test
    @DisplayName("处置后状态为已处置、净值清零，且不可再计提")
    void shouldDisposeAndRejectFurtherDepreciation() {
        FixedAsset asset = asset("1200", "0", 12, LocalDate.of(2026, 1, 1));

        asset.dispose(LocalDate.of(2026, 11, 30), new BigDecimal("300"));

        assertFalse(asset.inUse());
        assertEquals(FinanceStatus.ASSET_DISPOSED, asset.getStatus());
        assertEquals(0, asset.getNetBookValue().signum());
        assertEquals(0, asset.getAccumulatedDepreciation().compareTo(new BigDecimal("1200")));
        BizException exception = assertThrows(BizException.class,
                () -> asset.depreciate(new BigDecimal("10")));
        assertEquals(ErpErrorCode.ASSET_ALREADY_DISPOSED, exception.getCode());
    }

    @Test
    @DisplayName("原值、使用月数、残值率非法时拒绝建卡")
    void shouldRejectInvalidAsset() {
        assertEquals(ErpErrorCode.ASSET_INVALID, assertThrows(BizException.class,
                () -> asset("0", "0", 12, LocalDate.of(2026, 1, 1))).getCode());
        assertEquals(ErpErrorCode.ASSET_INVALID, assertThrows(BizException.class,
                () -> asset("100", "0", 0, LocalDate.of(2026, 1, 1))).getCode());
        assertEquals(ErpErrorCode.ASSET_INVALID, assertThrows(BizException.class,
                () -> asset("100", "1", 12, LocalDate.of(2026, 1, 1))).getCode());
    }

    /**
     * 构造资产。
     *
     * @param cost 原值
     * @param rate 残值率
     * @param months 使用月数
     * @param date 购入日期
     * @return 资产
     */
    private FixedAsset asset(String cost, String rate, int months, LocalDate date) {
        return FixedAsset.create("FA-001", "测试设备", "设备", "生产部", "一号车间", date,
                new BigDecimal(cost), new BigDecimal(rate), months, null, null);
    }
}

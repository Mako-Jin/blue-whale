package com.bluewhale.erp.qc.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link AqlSampler} 抽样方案计算单元测试。
 *
 * @author BlueWhale
 */
class AqlSamplerTest {

    @Test
    @DisplayName("按批量区间取样本量")
    void shouldResolveSampleSizeByLotRange() {
        assertEquals(2, sample(8));
        assertEquals(3, sample(9));
        assertEquals(5, sample(25));
        assertEquals(8, sample(26));
        assertEquals(13, sample(90));
        assertEquals(20, sample(150));
        assertEquals(32, sample(280));
        assertEquals(50, sample(500));
        assertEquals(80, sample(1200));
        assertEquals(125, sample(3200));
        assertEquals(200, sample(10000));
        assertEquals(315, sample(35000));
        assertEquals(500, sample(150000));
        assertEquals(800, sample(500000));
        assertEquals(1250, sample(500001));
    }

    @Test
    @DisplayName("样本量不超过送检批量")
    void shouldCapSampleSizeAtLotSize() {
        assertEquals(1, sample(1));
    }

    @Test
    @DisplayName("按 AQL 与样本量计算接收数 Ac 与拒收数 Re")
    void shouldComputeAcceptAndRejectNumbers() {
        AqlSampler sampler = AqlSampler.of(new BigDecimal("2.5"), new BigDecimal("1200"));

        assertEquals(80, sampler.getSampleSize());
        assertEquals(2, sampler.getAcceptNumber());
        assertEquals(3, sampler.getRejectNumber());
    }

    @Test
    @DisplayName("样本量小于 AQL 时接收数为 0")
    void shouldAllowZeroAcceptNumber() {
        AqlSampler sampler = AqlSampler.of(new BigDecimal("1.5"), new BigDecimal("10"));

        assertEquals(3, sampler.getSampleSize());
        assertEquals(0, sampler.getAcceptNumber());
        assertEquals(1, sampler.getRejectNumber());
    }

    @Test
    @DisplayName("非法 AQL 水平拒绝计算")
    void shouldRejectInvalidLevel() {
        BizException exception = assertThrows(BizException.class,
                () -> AqlSampler.of(new BigDecimal("3.0"), new BigDecimal("100")));

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("AQL 为空或批量非正拒绝计算")
    void shouldRejectNullLevelAndNonPositiveLot() {
        BizException nullLevel = assertThrows(BizException.class,
                () -> AqlSampler.of(null, new BigDecimal("100")));
        BizException zeroLot = assertThrows(BizException.class,
                () -> AqlSampler.of(new BigDecimal("1.0"), BigDecimal.ZERO));

        assertEquals(ErpErrorCode.QC_INVALID, nullLevel.getCode());
        assertEquals(ErpErrorCode.QUANTITY_INVALID, zeroLot.getCode());
    }

    /**
     * 按标准 AQL 水平计算样本量。
     *
     * @param lot 送检批量
     * @return 样本量
     */
    private int sample(long lot) {
        return AqlSampler.of(new BigDecimal("1.0"), BigDecimal.valueOf(lot)).getSampleSize();
    }
}

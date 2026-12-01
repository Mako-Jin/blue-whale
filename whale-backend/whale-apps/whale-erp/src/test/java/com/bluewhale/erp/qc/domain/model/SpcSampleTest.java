package com.bluewhale.erp.qc.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link SpcSample} 样本校验单元测试。
 *
 * @author BlueWhale
 */
class SpcSampleTest {

    @Test
    @DisplayName("物料编码为空拒绝")
    void shouldRejectMissingItemCode() {
        SpcSample sample = sample();
        sample.setItemCode("  ");

        BizException exception = assertThrows(BizException.class, sample::validate);

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("质量特性为空拒绝")
    void shouldRejectMissingCharacteristic() {
        SpcSample sample = sample();
        sample.setCharacteristic(" ");

        BizException exception = assertThrows(BizException.class, sample::validate);

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("实测值为空拒绝")
    void shouldRejectMissingMeasuredValue() {
        SpcSample sample = sample();
        sample.setMeasuredValue(null);

        BizException exception = assertThrows(BizException.class, sample::validate);

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("规格上限不大于下限拒绝")
    void shouldRejectInvalidSpecLimits() {
        SpcSample sample = sample();
        sample.setUsl(new BigDecimal("10"));
        sample.setLsl(new BigDecimal("10"));

        BizException exception = assertThrows(BizException.class, sample::validate);

        assertEquals(ErpErrorCode.QC_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("空白设备编码规范化为空")
    void shouldNormalizeBlankEquipmentNo() {
        SpcSample sample = sample();
        sample.setEquipmentNo("   ");

        sample.validate();

        assertNull(sample.getEquipmentNo());
    }

    @Test
    @DisplayName("实测值允许为负")
    void shouldAllowNegativeMeasuredValue() {
        SpcSample sample = sample();
        sample.setMeasuredValue(new BigDecimal("-1.5"));

        sample.validate();

        assertEquals(0, sample.getMeasuredValue().compareTo(new BigDecimal("-1.5")));
    }

    /**
     * 构造合法样本。
     *
     * @return 样本
     */
    private SpcSample sample() {
        SpcSample sample = new SpcSample();
        sample.setItemCode("ITEM-001");
        sample.setCharacteristic("外径");
        sample.setMeasuredValue(new BigDecimal("10.02"));
        sample.setMeasureDate(LocalDate.of(2026, 12, 1));
        sample.setSampleNo(1);
        return sample;
    }
}

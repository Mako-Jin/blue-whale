package com.bluewhale.erp.qc.domain.model;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

/**
 * {@link ProcessCapability} 过程能力计算单元测试。
 *
 * @author BlueWhale
 */
class ProcessCapabilityTest {

    @Test
    @DisplayName("双边规格按样本标准差计算 Cp/Cpk")
    void shouldCalculateTwoSidedCapability() {
        ProcessCapability capability = ProcessCapability.of(values("9", "10", "11"),
                new BigDecimal("14"), new BigDecimal("6"));

        assertEquals(3, capability.getSampleCount());
        assertEquals(0, capability.getMean().compareTo(new BigDecimal("10")));
        assertEquals(0, capability.getStdDev().compareTo(BigDecimal.ONE));
        assertEquals(0, capability.getCp().compareTo(new BigDecimal("1.3333")));
        assertEquals(0, capability.getCpu().compareTo(new BigDecimal("1.3333")));
        assertEquals(0, capability.getCpl().compareTo(new BigDecimal("1.3333")));
        assertEquals(0, capability.getCpk().compareTo(new BigDecimal("1.3333")));
        assertEquals(ProcessCapability.GRADE_ADEQUATE, capability.getGrade());
        assertEquals(0, capability.getMinValue().compareTo(new BigDecimal("9")));
        assertEquals(0, capability.getMaxValue().compareTo(new BigDecimal("11")));
    }

    @Test
    @DisplayName("单边规格仅计算对应单侧指数")
    void shouldCalculateOneSidedCapability() {
        ProcessCapability capability = ProcessCapability.of(values("9", "10", "11"),
                new BigDecimal("14"), null);

        assertNull(capability.getCp());
        assertNull(capability.getCpl());
        assertEquals(0, capability.getCpu().compareTo(new BigDecimal("1.3333")));
        assertEquals(0, capability.getCpk().compareTo(new BigDecimal("1.3333")));
    }

    @Test
    @DisplayName("标准差为零不计算指数")
    void shouldNotCalculateWhenNoVariation() {
        ProcessCapability capability = ProcessCapability.of(values("10", "10", "10"),
                new BigDecimal("14"), new BigDecimal("6"));

        assertEquals(0, capability.getStdDev().compareTo(BigDecimal.ZERO));
        assertNull(capability.getCp());
        assertNull(capability.getCpk());
        assertEquals(ProcessCapability.GRADE_UNKNOWN, capability.getGrade());
    }

    @Test
    @DisplayName("样本不足两个只返回均值")
    void shouldOnlyReturnMeanForSingleSample() {
        ProcessCapability capability = ProcessCapability.of(values("10"),
                new BigDecimal("14"), new BigDecimal("6"));

        assertEquals(1, capability.getSampleCount());
        assertEquals(0, capability.getMean().compareTo(new BigDecimal("10")));
        assertNull(capability.getStdDev());
        assertNull(capability.getCpk());
        assertEquals(ProcessCapability.GRADE_UNKNOWN, capability.getGrade());
    }

    @Test
    @DisplayName("按 Cpk 阈值判定能力等级")
    void shouldGradeByThreshold() {
        assertEquals(ProcessCapability.GRADE_EXCELLENT, grade(new BigDecimal("16"), new BigDecimal("4")));
        assertEquals(ProcessCapability.GRADE_ADEQUATE, grade(new BigDecimal("15"), new BigDecimal("5")));
        assertEquals(ProcessCapability.GRADE_MARGINAL, grade(new BigDecimal("13.9"), new BigDecimal("6.1")));
        assertEquals(ProcessCapability.GRADE_INADEQUATE, grade(new BigDecimal("12.9"), new BigDecimal("7.1")));
    }

    /**
     * 计算指定规格下的能力等级。
     *
     * @param usl 规格上限
     * @param lsl 规格下限
     * @return 等级
     */
    private String grade(BigDecimal usl, BigDecimal lsl) {
        return ProcessCapability.of(values("9", "10", "11"), usl, lsl).getGrade();
    }

    /**
     * 构造实测值列表。
     *
     * @param values 实测值字符串
     * @return 实测值列表
     */
    private List<BigDecimal> values(String... values) {
        return java.util.Arrays.stream(values).map(BigDecimal::new).toList();
    }
}

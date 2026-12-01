package com.bluewhale.erp.hr.domain.model;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

/**
 * {@link PerformanceScorer} 360 评估权重汇总单元测试。
 *
 * @author BlueWhale
 */
class PerformanceScorerTest {

    @Test
    @DisplayName("指标权重 × 评估人权重两级加权汇总并定级")
    void shouldScoreByKpiAndRaterWeights() {
        List<Kpi> kpis = List.of(kpi(1L, "60"), kpi(2L, "40"));
        List<Appraisal> appraisals = List.of(
                appraisal(1L, "90", HrStatus.EVALUATOR_MANAGER, "E900"),
                appraisal(2L, "80", HrStatus.EVALUATOR_MANAGER, "E900"),
                appraisal(1L, "70", HrStatus.EVALUATOR_SELF, "E001"),
                appraisal(2L, "60", HrStatus.EVALUATOR_SELF, "E001"));

        List<PerfResult> results = PerformanceScorer.score(cycle(), kpis, appraisals);

        assertEquals(1, results.size());
        PerfResult result = results.get(0);
        assertEquals("E001", result.getEmployeeNo());
        assertEquals(0, result.getManagerScore().compareTo(new BigDecimal("86")));
        assertEquals(0, result.getSelfScore().compareTo(new BigDecimal("66")));
        assertNull(result.getPeerScore());
        assertEquals(0, result.getTotalScore().compareTo(new BigDecimal("81.00")));
        assertEquals("B", result.getGrade());
    }

    @Test
    @DisplayName("某类评估人无评分时按剩余权重重新归一")
    void shouldRenormalizeWhenRaterTypeAbsent() {
        List<PerfResult> results = PerformanceScorer.score(cycle(),
                List.of(kpi(1L, "50"), kpi(2L, "50")),
                List.of(appraisal(1L, "90", HrStatus.EVALUATOR_MANAGER, "E900"),
                        appraisal(2L, "90", HrStatus.EVALUATOR_MANAGER, "E900")));

        assertEquals(0, results.get(0).getTotalScore().compareTo(new BigDecimal("90.00")));
        assertEquals("A", results.get(0).getGrade());
    }

    @Test
    @DisplayName("评估人权重全为 0 时退化为评分算术平均")
    void shouldFallbackToSimpleAverageWhenAllWeightsZero() {
        PerformanceCycle cycle = cycle();
        cycle.setSelfWeight(BigDecimal.ZERO);
        cycle.setManagerWeight(BigDecimal.ZERO);
        cycle.setPeerWeight(BigDecimal.ZERO);

        List<PerfResult> results = PerformanceScorer.score(cycle,
                List.of(kpi(1L, "50"), kpi(2L, "50")),
                List.of(appraisal(1L, "90", HrStatus.EVALUATOR_MANAGER, "E900"),
                        appraisal(2L, "80", HrStatus.EVALUATOR_SELF, "E001")));

        assertEquals(0, results.get(0).getTotalScore().compareTo(new BigDecimal("85.00")));
    }

    @Test
    @DisplayName("指标权重全为 0 时同一评估人取算术平均")
    void shouldFallbackToSimpleAverageWhenKpiWeightsZero() {
        List<PerfResult> results = PerformanceScorer.score(cycle(),
                List.of(kpi(1L, "0"), kpi(2L, "0")),
                List.of(appraisal(1L, "90", HrStatus.EVALUATOR_MANAGER, "E900"),
                        appraisal(2L, "70", HrStatus.EVALUATOR_MANAGER, "E900")));

        assertEquals(0, results.get(0).getManagerScore().compareTo(new BigDecimal("80")));
    }

    @Test
    @DisplayName("结果按员工编号升序且姓名取评分快照")
    void shouldSortByEmployeeNo() {
        Appraisal second = appraisal(1L, "70", HrStatus.EVALUATOR_MANAGER, "E900");
        second.setEmployeeNo("E002");
        second.setEmployeeName("李四");
        List<PerfResult> results = PerformanceScorer.score(cycle(), List.of(kpi(1L, "100")),
                List.of(second, appraisal(1L, "80", HrStatus.EVALUATOR_MANAGER, "E900")));

        assertEquals(List.of("E001", "E002"),
                results.stream().map(PerfResult::getEmployeeNo).toList());
        assertEquals("李四", results.get(1).getEmployeeName());
    }

    /**
     * 构造绩效周期（默认权重 20/60/20）。
     *
     * @return 周期
     */
    private PerformanceCycle cycle() {
        PerformanceCycle cycle = new PerformanceCycle();
        cycle.setId(1L);
        cycle.setStatus(HrStatus.CYCLE_IN_PROGRESS);
        return cycle;
    }

    /**
     * 构造指标。
     *
     * @param id 主键
     * @param weight 权重
     * @return 指标
     */
    private Kpi kpi(Long id, String weight) {
        Kpi kpi = new Kpi();
        kpi.setId(id);
        kpi.setCycleId(1L);
        kpi.setName("指标" + id);
        kpi.setWeight(new BigDecimal(weight));
        return kpi;
    }

    /**
     * 构造考核评分。
     *
     * @param kpiId 指标主键
     * @param score 得分
     * @param evaluatorType 评估人类型
     * @param evaluatorNo 评估人编号
     * @return 考核评分
     */
    private Appraisal appraisal(Long kpiId, String score, String evaluatorType, String evaluatorNo) {
        Appraisal appraisal = new Appraisal();
        appraisal.setCycleId(1L);
        appraisal.setKpiId(kpiId);
        appraisal.setEmployeeNo("E001");
        appraisal.setEmployeeName("张三");
        appraisal.setEvaluatorType(evaluatorType);
        appraisal.setEvaluatorNo(evaluatorNo);
        appraisal.setScore(new BigDecimal(score));
        return appraisal;
    }
}

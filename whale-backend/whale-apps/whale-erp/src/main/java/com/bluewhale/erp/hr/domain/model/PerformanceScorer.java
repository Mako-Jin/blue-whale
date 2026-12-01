package com.bluewhale.erp.hr.domain.model;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 绩效汇总领域服务：把多评估人、多指标的评分按指标权重与评估人权重汇总为员工总分。
 *
 * <p>计算口径：</p>
 * <ol>
 *   <li>某一评估人对某员工的得分 = Σ(指标得分 × 指标权重) / Σ(指标权重)；指标权重全为 0 时取算术平均；</li>
 *   <li>员工总分 = Σ(评估人得分 × 评估人类型权重) / Σ(参与评估的类型权重)；
 *       某类型无评分时按剩余类型重新归一，避免把「还没人评」当成 0 分；</li>
 *   <li>全部参与类型权重为 0 时退化为所有评分的算术平均；总分保留 2 位小数并封顶 0–100。</li>
 * </ol>
 *
 * @author BlueWhale
 */
public final class PerformanceScorer {

    /** 中间计算精度 */
    private static final int CALC_SCALE = 4;

    /** 结果精度 */
    private static final int SCORE_SCALE = 2;

    /** 最低分 */
    private static final BigDecimal MIN_SCORE = BigDecimal.ZERO;

    /** 最高分 */
    private static final BigDecimal MAX_SCORE = new BigDecimal("100");

    /**
     * 计算周期内每名员工的绩效结果。
     *
     * @param cycle 绩效周期（含评估人权重）
     * @param kpis 周期指标
     * @param appraisals 考核评分
     * @return 绩效结果（按员工编号升序）
     */
    public static List<PerfResult> score(PerformanceCycle cycle, List<Kpi> kpis, List<Appraisal> appraisals) {
        Map<Long, BigDecimal> kpiWeights = new HashMap<>();
        if (kpis != null) {
            for (Kpi kpi : kpis) {
                kpiWeights.put(kpi.getId(), kpi.getWeight() == null ? BigDecimal.ZERO : kpi.getWeight());
            }
        }
        Map<String, List<Appraisal>> byEmployee = new LinkedHashMap<>();
        if (appraisals != null) {
            for (Appraisal appraisal : appraisals) {
                if (appraisal.getEmployeeNo() == null || appraisal.getEmployeeNo().isBlank()) {
                    continue;
                }
                byEmployee.computeIfAbsent(appraisal.getEmployeeNo(), key -> new ArrayList<>()).add(appraisal);
            }
        }
        List<PerfResult> results = new ArrayList<>();
        for (Map.Entry<String, List<Appraisal>> entry : byEmployee.entrySet()) {
            results.add(scoreEmployee(cycle, kpiWeights, entry.getKey(), entry.getValue()));
        }
        results.sort(Comparator.comparing(PerfResult::getEmployeeNo));
        return results;
    }

    /**
     * 计算单个员工的绩效结果。
     *
     * @param cycle 绩效周期
     * @param kpiWeights 指标权重
     * @param employeeNo 员工编号
     * @param appraisals 该员工全部评分
     * @return 绩效结果
     */
    private static PerfResult scoreEmployee(PerformanceCycle cycle, Map<Long, BigDecimal> kpiWeights,
                                            String employeeNo, List<Appraisal> appraisals) {
        Map<String, List<Appraisal>> byType = new HashMap<>();
        for (Appraisal appraisal : appraisals) {
            String type = appraisal.getEvaluatorType() == null || appraisal.getEvaluatorType().isBlank()
                    ? HrStatus.EVALUATOR_MANAGER : appraisal.getEvaluatorType();
            byType.computeIfAbsent(type, key -> new ArrayList<>()).add(appraisal);
        }
        BigDecimal selfScore = typeScore(byType.get(HrStatus.EVALUATOR_SELF), kpiWeights);
        BigDecimal managerScore = typeScore(byType.get(HrStatus.EVALUATOR_MANAGER), kpiWeights);
        BigDecimal peerScore = typeScore(byType.get(HrStatus.EVALUATOR_PEER), kpiWeights);
        BigDecimal weightedSum = BigDecimal.ZERO;
        BigDecimal weightSum = BigDecimal.ZERO;
        if (selfScore != null) {
            weightedSum = weightedSum.add(selfScore.multiply(weightOf(cycle.getSelfWeight())));
            weightSum = weightSum.add(weightOf(cycle.getSelfWeight()));
        }
        if (managerScore != null) {
            weightedSum = weightedSum.add(managerScore.multiply(weightOf(cycle.getManagerWeight())));
            weightSum = weightSum.add(weightOf(cycle.getManagerWeight()));
        }
        if (peerScore != null) {
            weightedSum = weightedSum.add(peerScore.multiply(weightOf(cycle.getPeerWeight())));
            weightSum = weightSum.add(weightOf(cycle.getPeerWeight()));
        }
        BigDecimal total = weightSum.signum() > 0
                ? weightedSum.divide(weightSum, CALC_SCALE, RoundingMode.HALF_UP)
                : simpleAverage(appraisals);
        total = clamp(total).setScale(SCORE_SCALE, RoundingMode.HALF_UP);
        PerfResult result = new PerfResult();
        result.setCycleId(cycle.getId());
        result.setEmployeeNo(employeeNo);
        result.setEmployeeName(appraisals.get(0).getEmployeeName());
        result.setSelfScore(selfScore);
        result.setManagerScore(managerScore);
        result.setPeerScore(peerScore);
        result.setTotalScore(total);
        result.setGrade(Appraisal.gradeOf(total));
        return result;
    }

    /**
     * 计算某一评估人对员工的加权得分。
     *
     * @param appraisals 该类型的评分
     * @param kpiWeights 指标权重
     * @return 加权得分；无有效评分时返回空
     */
    private static BigDecimal typeScore(List<Appraisal> appraisals, Map<Long, BigDecimal> kpiWeights) {
        if (appraisals == null || appraisals.isEmpty()) {
            return null;
        }
        BigDecimal weighted = BigDecimal.ZERO;
        BigDecimal weight = BigDecimal.ZERO;
        List<BigDecimal> scores = new ArrayList<>();
        for (Appraisal appraisal : appraisals) {
            if (appraisal.getScore() == null) {
                continue;
            }
            scores.add(appraisal.getScore());
            BigDecimal kpiWeight = kpiWeights.getOrDefault(appraisal.getKpiId(), BigDecimal.ZERO);
            weighted = weighted.add(appraisal.getScore().multiply(kpiWeight));
            weight = weight.add(kpiWeight);
        }
        if (scores.isEmpty()) {
            return null;
        }
        if (weight.signum() > 0) {
            return weighted.divide(weight, CALC_SCALE, RoundingMode.HALF_UP);
        }
        return average(scores);
    }

    /**
     * 全部评分算术平均。
     *
     * @param appraisals 评分
     * @return 平均分
     */
    private static BigDecimal simpleAverage(List<Appraisal> appraisals) {
        List<BigDecimal> scores = appraisals.stream()
                .map(Appraisal::getScore)
                .filter(score -> score != null)
                .toList();
        return scores.isEmpty() ? BigDecimal.ZERO : average(scores);
    }

    /**
     * 数值列表平均。
     *
     * @param scores 分数列表
     * @return 平均分
     */
    private static BigDecimal average(List<BigDecimal> scores) {
        BigDecimal sum = BigDecimal.ZERO;
        for (BigDecimal score : scores) {
            sum = sum.add(score);
        }
        return sum.divide(BigDecimal.valueOf(scores.size()), CALC_SCALE, RoundingMode.HALF_UP);
    }

    /**
     * 权重为空时按 0 处理。
     *
     * @param weight 权重
     * @return 权重
     */
    private static BigDecimal weightOf(BigDecimal weight) {
        return weight == null ? BigDecimal.ZERO : weight;
    }

    /**
     * 总分封顶 0–100。
     *
     * @param score 得分
     * @return 合法得分
     */
    private static BigDecimal clamp(BigDecimal score) {
        if (score.compareTo(MIN_SCORE) < 0) {
            return MIN_SCORE;
        }
        if (score.compareTo(MAX_SCORE) > 0) {
            return MAX_SCORE;
        }
        return score;
    }

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private PerformanceScorer() {
    }
}

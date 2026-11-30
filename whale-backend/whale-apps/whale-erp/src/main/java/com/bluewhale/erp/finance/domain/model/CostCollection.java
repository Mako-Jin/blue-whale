package com.bluewhale.erp.finance.domain.model;

import com.bluewhale.erp.common.Amounts;
import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.Set;

/**
 * 成本归集记录（期间 + 成本中心 + 成本类型）。
 *
 * <p>不变量：期间为 yyyyMM、成本中心非空、成本类型属于材料/人工/制造费用、
 * 金额非负且最多两位小数。</p>
 *
 * @author BlueWhale
 */
@Data
public class CostCollection {

    /** 期间格式 */
    private static final DateTimeFormatter PERIOD_FORMATTER = DateTimeFormatter.ofPattern("yyyyMM");

    /** 允许的成本类型 */
    private static final Set<String> COST_TYPES =
            Set.of(FinanceStatus.COST_MATERIAL, FinanceStatus.COST_LABOR, FinanceStatus.COST_OVERHEAD);

    /** 主键 */
    private Long id;

    /** 期间 yyyyMM */
    private String periodCode;

    /** 成本中心 */
    private String costCenter;

    /** 成本类型：MATERIAL / LABOR / OVERHEAD */
    private String costType;

    /** 归集金额 */
    private BigDecimal amount;

    /** 备注 */
    private String remark;

    /**
     * 新建成本归集记录。
     *
     * @param periodCode 期间 yyyyMM
     * @param costCenter 成本中心
     * @param costType   成本类型
     * @param amount     金额
     * @param remark     备注
     * @return 归集记录
     */
    public static CostCollection create(String periodCode, String costCenter, String costType,
                                        BigDecimal amount, String remark) {
        if (costCenter == null || costCenter.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.COST_INVALID, "成本中心不能为空");
        }
        String type = normalizeType(costType);
        CostCollection collection = new CostCollection();
        collection.setPeriodCode(normalizePeriod(periodCode));
        collection.setCostCenter(costCenter.trim());
        collection.setCostType(type);
        collection.setAmount(normalizeAmount(amount));
        collection.setRemark(remark);
        return collection;
    }

    /**
     * 修改归集金额与备注。
     *
     * @param amount 金额
     * @param remark 备注
     */
    public void update(BigDecimal amount, String remark) {
        setAmount(normalizeAmount(amount));
        setRemark(remark);
    }

    /**
     * 规范化成本类型。
     *
     * @param costType 成本类型
     * @return 大写成本类型
     */
    public static String normalizeType(String costType) {
        String type = costType == null ? "" : costType.trim().toUpperCase();
        if (!COST_TYPES.contains(type)) {
            throw ErpErrorCode.exception(ErpErrorCode.COST_INVALID,
                    "成本类型须为 MATERIAL / LABOR / OVERHEAD");
        }
        return type;
    }

    /**
     * 规范化并校验期间。
     *
     * @param periodCode 期间 yyyyMM
     * @return 期间
     */
    public static String normalizePeriod(String periodCode) {
        if (periodCode == null || periodCode.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.COST_INVALID, "期间不能为空");
        }
        try {
            YearMonth.parse(periodCode.trim(), PERIOD_FORMATTER);
        } catch (DateTimeParseException exception) {
            throw ErpErrorCode.exception(ErpErrorCode.COST_INVALID, "期间格式应为 yyyyMM");
        }
        return periodCode.trim();
    }

    /**
     * 规范化金额：非负、两位小数。
     *
     * @param amount 金额
     * @return 金额
     */
    private static BigDecimal normalizeAmount(BigDecimal amount) {
        return Amounts.nonNegative(amount, "归集金额").setScale(Amounts.SCALE, RoundingMode.HALF_UP);
    }
}

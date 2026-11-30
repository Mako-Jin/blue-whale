package com.bluewhale.erp.mfg.application.view;

import com.bluewhale.erp.common.Quantities;
import com.bluewhale.erp.mfg.domain.model.ForecastLine;
import lombok.Data;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * 预测准确率回算行：某一期间、某一物料的预测数量与实际发货数量对比。
 *
 * <p>准确率口径：{@code max(0, 1 - |实际 - 预测| / max(实际, 1))}，
 * 取值范围 {@code [0, 1]}，保留 4 位小数；实际发货为 0 时以 1 为分母下限，
 * 只要存在预测偏差准确率即为 0。</p>
 *
 * @author BlueWhale
 */
@Data
public class ForecastAccuracyView {

    /** 准确率小数位 */
    private static final int RATE_SCALE = 4;

    /** 预测期间（YYYY-MM） */
    private String period;

    /** 物料主键 */
    private Long itemId;

    /** 物料编码 */
    private String itemCode;

    /** 物料名称 */
    private String itemName;

    /** 计量单位 */
    private String uom;

    /** 预测数量（最新已发布版本） */
    private BigDecimal forecastQuantity;

    /** 实际发货数量 */
    private BigDecimal actualQuantity;

    /** 偏差 = 实际 - 预测 */
    private BigDecimal variance;

    /** 准确率（0–1，保留 4 位小数） */
    private BigDecimal accuracyRate;

    /**
     * 由预测分录与实际发货量构建视图。
     *
     * @param period 预测期间
     * @param line   预测分录
     * @param actual 实际发货数量（为空视为 0）
     * @return 视图
     */
    public static ForecastAccuracyView of(String period, ForecastLine line, BigDecimal actual) {
        BigDecimal forecast = line.getQuantity() == null ? BigDecimal.ZERO : line.getQuantity();
        BigDecimal shipped = actual == null ? BigDecimal.ZERO : actual;
        BigDecimal deviation = shipped.subtract(forecast).abs();
        BigDecimal base = shipped.max(BigDecimal.ONE);
        BigDecimal rate = BigDecimal.ONE.subtract(deviation.divide(base, RATE_SCALE, RoundingMode.HALF_UP));
        if (rate.signum() < 0) {
            rate = BigDecimal.ZERO.setScale(RATE_SCALE, RoundingMode.HALF_UP);
        }
        ForecastAccuracyView view = new ForecastAccuracyView();
        view.setPeriod(period);
        view.setItemId(line.getItemId());
        view.setItemCode(line.getItemCode());
        view.setItemName(line.getItemName());
        view.setUom(line.getUom());
        view.setForecastQuantity(forecast.setScale(Quantities.SCALE, RoundingMode.HALF_UP));
        view.setActualQuantity(shipped.setScale(Quantities.SCALE, RoundingMode.HALF_UP));
        view.setVariance(shipped.subtract(forecast).setScale(Quantities.SCALE, RoundingMode.HALF_UP));
        view.setAccuracyRate(rate);
        return view;
    }
}

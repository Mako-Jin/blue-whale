package com.bluewhale.erp.mfg.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.common.Quantities;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 生产订单联产品 / 副产品。
 *
 * <p>联产品（{@code COPRODUCT}）与副产品（{@code BYPRODUCT}）随主产出按完工比例入库，
 * 入库成本按整单领料成本与 {@code costShare} 分摊，主产品吸收剩余成本。</p>
 *
 * @author BlueWhale
 */
@Data
public class ProductionCoproduct {

    /** 联产品 */
    public static final String COPRODUCT = "COPRODUCT";

    /** 副产品 */
    public static final String BYPRODUCT = "BYPRODUCT";

    /** 行号 */
    private Integer lineNo;

    /** 物料主键 */
    private Long itemId;

    /** 物料编码快照 */
    private String itemCode;

    /** 物料名称快照 */
    private String itemName;

    /** 计量单位 */
    private String uom;

    /** 产出类型：COPRODUCT / BYPRODUCT */
    private String outputType;

    /** 整单计划产出数量 */
    private BigDecimal plannedQuantity;

    /** 材料成本分摊比例（0–1） */
    private BigDecimal costShare;

    /** 累计已入库数量 */
    private BigDecimal receivedQuantity;

    /** 累计已入库成本 */
    private BigDecimal receivedCost;

    /**
     * 校验联副产品定义。
     */
    public void validate() {
        if (itemCode == null || itemCode.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.MFG_INVALID, "联副产品物料不能为空");
        }
        if (!COPRODUCT.equals(outputType) && !BYPRODUCT.equals(outputType)) {
            throw ErpErrorCode.exception(ErpErrorCode.MFG_INVALID, "联副产品类型必须为 COPRODUCT 或 BYPRODUCT");
        }
        Quantities.requirePositive(plannedQuantity, "联副产品数量");
        BigDecimal share = costShare == null ? BigDecimal.ZERO : costShare;
        if (share.signum() < 0 || share.compareTo(BigDecimal.ONE) > 0) {
            throw ErpErrorCode.exception(ErpErrorCode.MFG_INVALID, "联副产品成本分摊比例应在 0 到 1 之间");
        }
    }

    /**
     * 累加入库数量与成本。
     *
     * @param quantity 本次入库数量
     * @param amount   本次入库成本
     */
    public void receive(BigDecimal quantity, BigDecimal amount) {
        BigDecimal addQuantity = quantity == null ? BigDecimal.ZERO : quantity;
        BigDecimal addAmount = amount == null ? BigDecimal.ZERO : amount;
        receivedQuantity = (receivedQuantity == null ? BigDecimal.ZERO : receivedQuantity).add(addQuantity);
        receivedCost = (receivedCost == null ? BigDecimal.ZERO : receivedCost).add(addAmount);
    }
}

package com.bluewhale.erp.scm.domain.port;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Map;

/**
 * 发货目录端口：生产计划只读取发货出库数量，不直接访问库存流水表。
 *
 * @author BlueWhale
 */
public interface ShipmentCatalog {

    /**
     * 汇总指定时间区间内按物料归集的发货出库数量。
     *
     * <p>口径：库存流水来源类型为发货（{@code SHIPMENT}）、方向为出库（{@code OUT}），
     * 发生时间落在 {@code [fromInclusive, toExclusive)}。退货冲减不计入。</p>
     *
     * @param fromInclusive 起始时间（含）
     * @param toExclusive   截止时间（不含）
     * @return 物料主键 → 发货数量；无发货记录的物料不在结果中
     */
    Map<Long, BigDecimal> shippedQuantityByItem(LocalDateTime fromInclusive, LocalDateTime toExclusive);
}

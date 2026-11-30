package com.bluewhale.erp.scm.infrastructure.catalog;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.bluewhale.erp.scm.domain.model.ScmStatus;
import com.bluewhale.erp.scm.domain.port.ShipmentCatalog;
import com.bluewhale.erp.scm.infrastructure.persistence.entity.StockMovementEntity;
import com.bluewhale.erp.scm.infrastructure.persistence.mapper.StockMovementMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

/**
 * 发货目录实现：按物料聚合 {@code erp_scm_stock_movement} 的发货出库流水。
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class ShipmentCatalogImpl implements ShipmentCatalog {

    /** 物料主键列别名 */
    private static final String COL_ITEM_ID = "item_id";

    /** 发货数量合计列别名 */
    private static final String COL_SHIPPED = "shipped_quantity";

    private final StockMovementMapper stockMovementMapper;

    @Override
    public Map<Long, BigDecimal> shippedQuantityByItem(LocalDateTime fromInclusive, LocalDateTime toExclusive) {
        QueryWrapper<StockMovementEntity> wrapper = new QueryWrapper<>();
        wrapper.select(COL_ITEM_ID, "SUM(quantity) AS " + COL_SHIPPED)
                .eq("source_type", ScmStatus.SOURCE_SHIPMENT)
                .eq("direction", ScmStatus.OUT)
                .ge("occurred_at", fromInclusive)
                .lt("occurred_at", toExclusive)
                .groupBy(COL_ITEM_ID);
        Map<Long, BigDecimal> result = new HashMap<>();
        for (Map<String, Object> row : stockMovementMapper.selectMaps(wrapper)) {
            Object itemId = value(row, COL_ITEM_ID);
            Object quantity = value(row, COL_SHIPPED);
            if (itemId == null || quantity == null) {
                continue;
            }
            result.put(((Number) itemId).longValue(), new BigDecimal(quantity.toString()));
        }
        return result;
    }

    /**
     * 读取聚合列值，兼容下划线列名与驼峰列名两种返回形式。
     *
     * @param row 聚合结果行
     * @param snakeCaseColumn 下划线列名
     * @return 列值；缺失返回 null
     */
    private Object value(Map<String, Object> row, String snakeCaseColumn) {
        Object value = row.get(snakeCaseColumn);
        if (value != null) {
            return value;
        }
        return row.get(toCamelCase(snakeCaseColumn));
    }

    /**
     * 下划线列名转驼峰。
     *
     * @param snakeCase 下划线列名
     * @return 驼峰列名
     */
    private String toCamelCase(String snakeCase) {
        StringBuilder builder = new StringBuilder();
        boolean upper = false;
        for (char ch : snakeCase.toCharArray()) {
            if (ch == '_') {
                upper = true;
                continue;
            }
            builder.append(upper ? Character.toUpperCase(ch) : ch);
            upper = false;
        }
        return builder.toString();
    }
}

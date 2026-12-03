package com.bluewhale.erp.analytics.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 出库成本事实只读实体，对应只读视图 {@code v_erp_bi_cost_fact}。
 *
 * @author BlueWhale
 */
@Data
@TableName("v_erp_bi_cost_fact")
public class CostFactEntity {

    /** 物料ID */
    private Long itemId;

    /** 物料编码 */
    private String itemCode;

    /** 物料名称 */
    private String itemName;

    /** 仓库ID */
    private Long warehouseId;

    /** 仓库名称（只读关联仓库主数据，缺失为空） */
    private String warehouseName;

    /** 发生日期 */
    private LocalDate occurredDate;

    /** 数量 */
    private BigDecimal quantity;

    /** 出库成本金额 */
    private BigDecimal amount;
}

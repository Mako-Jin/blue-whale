package com.bluewhale.erp.finance.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;

/**
 * 成本归集实体，对应表 {@code erp_fin_cost_collection}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_fin_cost_collection")
public class CostCollectionEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 期间 yyyyMM */
    private String periodCode;

    /** 成本中心 */
    private String costCenter;

    /** 成本类型 */
    private String costType;

    /** 归集金额 */
    private BigDecimal amount;

    /** 备注 */
    private String remark;
}

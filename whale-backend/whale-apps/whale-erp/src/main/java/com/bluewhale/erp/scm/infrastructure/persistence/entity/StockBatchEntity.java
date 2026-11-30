package com.bluewhale.erp.scm.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDate;

/**
 * 库存批次登记实体，对应表 {@code erp_scm_stock_batch}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_scm_stock_batch")
public class StockBatchEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 批次号 */
    private String batchNo;

    /** 物料 ID */
    private Long itemId;

    /** 物料编码 */
    private String itemCode;

    /** 物料名称 */
    private String itemName;

    /** 生产日期 */
    private LocalDate productionDate;

    /** 有效期至 */
    private LocalDate expiryDate;

    /** 首次登记来源类型 */
    private String sourceType;

    /** 首次登记来源单据号 */
    private String sourceId;

    /** 备注 */
    private String remark;
}

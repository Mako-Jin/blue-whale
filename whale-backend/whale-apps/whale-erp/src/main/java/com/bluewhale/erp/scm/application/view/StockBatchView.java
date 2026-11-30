package com.bluewhale.erp.scm.application.view;

import com.bluewhale.erp.scm.domain.model.StockBatch;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 库存批次视图（含批次当前可用数量）。
 *
 * @author BlueWhale
 */
@Data
public class StockBatchView {

    /** 批次主键 */
    private Long id;

    /** 批次号 */
    private String batchNo;

    /** 物料主键 */
    private Long itemId;

    /** 物料编码 */
    private String itemCode;

    /** 物料名称 */
    private String itemName;

    /** 生产日期 */
    private LocalDate productionDate;

    /** 有效期至 */
    private LocalDate expiryDate;

    /** 批次可用数量（入库减出库） */
    private BigDecimal quantity;

    /** 首次登记来源类型 */
    private String sourceType;

    /** 首次登记来源单据号 */
    private String sourceId;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param batch    批次
     * @param quantity 批次可用数量
     * @return 视图
     */
    public static StockBatchView of(StockBatch batch, BigDecimal quantity) {
        StockBatchView view = new StockBatchView();
        view.setId(batch.getId());
        view.setBatchNo(batch.getBatchNo());
        view.setItemId(batch.getItemId());
        view.setItemCode(batch.getItemCode());
        view.setItemName(batch.getItemName());
        view.setProductionDate(batch.getProductionDate());
        view.setExpiryDate(batch.getExpiryDate());
        view.setQuantity(quantity);
        view.setSourceType(batch.getSourceType());
        view.setSourceId(batch.getSourceId());
        view.setRemark(batch.getRemark());
        return view;
    }
}

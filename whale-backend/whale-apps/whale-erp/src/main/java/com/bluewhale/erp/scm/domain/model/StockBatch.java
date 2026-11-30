package com.bluewhale.erp.scm.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.time.LocalDate;

/**
 * 库存批次登记（按「物料 + 批次号」唯一）。
 *
 * <p>批次用于库存流水追溯：收货与完工入库登记批次，发货按批次扣减。
 * 库存余额仍按「物料 + 仓库」计价，批次只作为流水的追溯维度。</p>
 *
 * @author BlueWhale
 */
@Data
public class StockBatch {

    /** 主键 */
    private Long id;

    /** 批次号 */
    private String batchNo;

    /** 物料主键 */
    private Long itemId;

    /** 物料编码快照 */
    private String itemCode;

    /** 物料名称快照 */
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

    /**
     * 归一化批次号：去空白，空串视为未指定批次。
     *
     * @param batchNo 原始批次号
     * @return 归一化后的批次号；未指定返回 {@code null}
     */
    public static String normalize(String batchNo) {
        if (batchNo == null) {
            return null;
        }
        String trimmed = batchNo.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    /**
     * 校验生产日期与有效期关系。
     *
     * @param productionDate 生产日期
     * @param expiryDate     有效期至
     */
    public static void validateDates(LocalDate productionDate, LocalDate expiryDate) {
        if (productionDate != null && expiryDate != null && expiryDate.isBefore(productionDate)) {
            throw ErpErrorCode.exception(ErpErrorCode.BATCH_INVALID,
                    "有效期 " + expiryDate + " 早于生产日期 " + productionDate);
        }
    }

    /**
     * 构造待登记的批次。
     *
     * @param batchNo        批次号（必填）
     * @param itemId         物料主键
     * @param itemCode       物料编码
     * @param itemName       物料名称
     * @param productionDate 生产日期
     * @param expiryDate     有效期至
     * @param sourceType     首次登记来源类型
     * @param sourceId       首次登记来源单据号
     * @return 批次
     */
    public static StockBatch of(String batchNo, Long itemId, String itemCode, String itemName,
                                LocalDate productionDate, LocalDate expiryDate,
                                String sourceType, String sourceId) {
        String normalized = normalize(batchNo);
        if (normalized == null) {
            throw ErpErrorCode.exception(ErpErrorCode.BATCH_INVALID, "批次号不能为空");
        }
        validateDates(productionDate, expiryDate);
        StockBatch batch = new StockBatch();
        batch.setBatchNo(normalized);
        batch.setItemId(itemId);
        batch.setItemCode(itemCode);
        batch.setItemName(itemName);
        batch.setProductionDate(productionDate);
        batch.setExpiryDate(expiryDate);
        batch.setSourceType(sourceType);
        batch.setSourceId(sourceId);
        return batch;
    }
}

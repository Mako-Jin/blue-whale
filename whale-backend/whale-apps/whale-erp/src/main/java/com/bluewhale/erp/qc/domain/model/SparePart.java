package com.bluewhale.erp.qc.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.common.Quantities;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 设备备件清单聚合。
 *
 * <p>不变量：备件编号租户内唯一；名称必填；库存数量与最低库存量为非负数，空值视为零；
 * 库存低于最低库存量时标记低库存，便于提示补货。</p>
 *
 * @author BlueWhale
 */
@Data
public class SparePart {

    /** 主键 */
    private Long id;

    /** 备件编号 */
    private String spareNo;

    /** 备件名称 */
    private String name;

    /** 规格型号 */
    private String spec;

    /** 计量单位 */
    private String unit;

    /** 适用设备编码（空表示通用备件） */
    private String equipmentNo;

    /** 当前库存数量 */
    private BigDecimal stockQty;

    /** 最低库存量 */
    private BigDecimal minQty;

    /** 存放位置 */
    private String location;

    /** 备注 */
    private String remark;

    /**
     * 校验并规范化备件数据。
     */
    public void validateForCreate() {
        if (spareNo == null || spareNo.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "备件编号不能为空");
        }
        if (name == null || name.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "备件名称不能为空");
        }
        spareNo = spareNo.trim();
        name = name.trim();
        stockQty = Quantities.nonNegative(stockQty, "库存数量");
        minQty = Quantities.nonNegative(minQty, "最低库存量");
        if (equipmentNo != null && equipmentNo.isBlank()) {
            equipmentNo = null;
        }
    }

    /**
     * 判断备件是否低于最低库存量。
     *
     * @return 最低库存量大于零且当前库存低于最低量返回 true
     */
    public boolean lowStock() {
        return minQty != null && minQty.signum() > 0
                && stockQty != null && stockQty.compareTo(minQty) < 0;
    }
}

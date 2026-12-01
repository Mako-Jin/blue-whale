package com.bluewhale.erp.qc.application.view;

import com.bluewhale.erp.qc.domain.model.SparePart;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 设备备件视图。
 *
 * @author BlueWhale
 */
@Data
public class SparePartView {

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

    /** 适用设备编码 */
    private String equipmentNo;

    /** 当前库存数量 */
    private BigDecimal stockQty;

    /** 最低库存量 */
    private BigDecimal minQty;

    /** 存放位置 */
    private String location;

    /** 备注 */
    private String remark;

    /** 是否低于最低库存量 */
    private boolean lowStock;

    /**
     * 由领域对象构建视图。
     *
     * @param sparePart 备件
     * @return 视图
     */
    public static SparePartView of(SparePart sparePart) {
        SparePartView view = new SparePartView();
        view.setId(sparePart.getId());
        view.setSpareNo(sparePart.getSpareNo());
        view.setName(sparePart.getName());
        view.setSpec(sparePart.getSpec());
        view.setUnit(sparePart.getUnit());
        view.setEquipmentNo(sparePart.getEquipmentNo());
        view.setStockQty(sparePart.getStockQty());
        view.setMinQty(sparePart.getMinQty());
        view.setLocation(sparePart.getLocation());
        view.setRemark(sparePart.getRemark());
        view.setLowStock(sparePart.lowStock());
        return view;
    }
}

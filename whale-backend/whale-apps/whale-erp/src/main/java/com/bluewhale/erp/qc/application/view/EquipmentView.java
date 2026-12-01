package com.bluewhale.erp.qc.application.view;

import com.bluewhale.erp.qc.domain.model.Equipment;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 设备档案视图。
 *
 * @author BlueWhale
 */
@Data
public class EquipmentView {

    /** 主键 */
    private Long id;

    /** 设备编码 */
    private String equipmentNo;

    /** 设备名称 */
    private String name;

    /** 设备类型 */
    private String equipmentType;

    /** 安装位置 */
    private String location;

    /** 状态 */
    private String status;

    /** 购置日期 */
    private LocalDate purchaseDate;

    /** 资产编号 */
    private String assetNo;

    /** 资产原值 */
    private BigDecimal originalCost;

    /** 残值率（0–1） */
    private BigDecimal salvageRate;

    /** 预计使用月数 */
    private Integer usefulLifeMonths;

    /** 累计折旧 */
    private BigDecimal accumulatedDepreciation;

    /** 账面净值 */
    private BigDecimal netBookValue;

    /** 最后折旧期间 yyyyMM */
    private String lastDepreciationPeriod;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param equipment 设备
     * @return 视图
     */
    public static EquipmentView of(Equipment equipment) {
        EquipmentView view = new EquipmentView();
        view.setId(equipment.getId());
        view.setEquipmentNo(equipment.getEquipmentNo());
        view.setName(equipment.getName());
        view.setEquipmentType(equipment.getEquipmentType());
        view.setLocation(equipment.getLocation());
        view.setStatus(equipment.getStatus());
        view.setPurchaseDate(equipment.getPurchaseDate());
        view.setAssetNo(equipment.getAssetNo());
        view.setOriginalCost(equipment.getOriginalCost());
        view.setSalvageRate(equipment.getSalvageRate());
        view.setUsefulLifeMonths(equipment.getUsefulLifeMonths());
        view.setAccumulatedDepreciation(equipment.getAccumulatedDepreciation());
        view.setNetBookValue(equipment.getNetBookValue());
        view.setLastDepreciationPeriod(equipment.getLastDepreciationPeriod());
        view.setRemark(equipment.getRemark());
        return view;
    }
}

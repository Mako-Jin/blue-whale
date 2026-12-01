package com.bluewhale.erp.qc.application.view;

import com.bluewhale.erp.qc.domain.model.SpcSample;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * SPC 过程能力样本视图。
 *
 * @author BlueWhale
 */
@Data
public class SpcSampleView {

    /** 主键 */
    private Long id;

    /** 物料编码 */
    private String itemCode;

    /** 物料名称快照 */
    private String itemName;

    /** 质量特性 */
    private String characteristic;

    /** 设备/工序编码 */
    private String equipmentNo;

    /** 规格上限 */
    private BigDecimal usl;

    /** 规格下限 */
    private BigDecimal lsl;

    /** 目标值 */
    private BigDecimal targetValue;

    /** 实测值 */
    private BigDecimal measuredValue;

    /** 测量日期 */
    private LocalDate measureDate;

    /** 样本序号 */
    private Integer sampleNo;

    /** 测量人 */
    private String operator;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param sample 样本
     * @return 视图
     */
    public static SpcSampleView of(SpcSample sample) {
        SpcSampleView view = new SpcSampleView();
        view.setId(sample.getId());
        view.setItemCode(sample.getItemCode());
        view.setItemName(sample.getItemName());
        view.setCharacteristic(sample.getCharacteristic());
        view.setEquipmentNo(sample.getEquipmentNo());
        view.setUsl(sample.getUsl());
        view.setLsl(sample.getLsl());
        view.setTargetValue(sample.getTargetValue());
        view.setMeasuredValue(sample.getMeasuredValue());
        view.setMeasureDate(sample.getMeasureDate());
        view.setSampleNo(sample.getSampleNo());
        view.setOperator(sample.getOperator());
        view.setRemark(sample.getRemark());
        return view;
    }
}

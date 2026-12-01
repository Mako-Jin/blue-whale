package com.bluewhale.erp.qc.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * SPC 过程能力样本。
 *
 * <p>不变量：物料编码与质量特性非空；实测值必填（允许为负）；测量日期必填；
 * 规格上下限同时存在时上限必须大于下限；规格可缺失以兼容历史样本。</p>
 *
 * @author BlueWhale
 */
@Data
public class SpcSample {

    /** 主键 */
    private Long id;

    /** 物料编码 */
    private String itemCode;

    /** 物料名称快照 */
    private String itemName;

    /** 质量特性 */
    private String characteristic;

    /** 设备/工序编码（空表示未登记） */
    private String equipmentNo;

    /** 规格上限 USL */
    private BigDecimal usl;

    /** 规格下限 LSL */
    private BigDecimal lsl;

    /** 目标值 */
    private BigDecimal targetValue;

    /** 实测值 */
    private BigDecimal measuredValue;

    /** 测量日期 */
    private LocalDate measureDate;

    /** 样本序号（同批次内从 1 开始） */
    private Integer sampleNo;

    /** 测量人 */
    private String operator;

    /** 备注 */
    private String remark;

    /**
     * 校验并规范化样本数据。
     */
    public void validate() {
        if (itemCode == null || itemCode.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "SPC 物料编码不能为空");
        }
        if (characteristic == null || characteristic.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "SPC 质量特性不能为空");
        }
        if (measuredValue == null) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "SPC 实测值不能为空");
        }
        if (measureDate == null) {
            throw ErpErrorCode.exception(ErpErrorCode.DOC_DATE_INVALID, "SPC 测量日期不能为空");
        }
        if (usl != null && lsl != null && usl.compareTo(lsl) <= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.QC_INVALID, "SPC 规格上限必须大于规格下限");
        }
        itemCode = itemCode.trim();
        characteristic = characteristic.trim();
        itemName = trimToNull(itemName);
        equipmentNo = trimToNull(equipmentNo);
        operator = trimToNull(operator);
        remark = trimToNull(remark);
        if (sampleNo == null || sampleNo < 1) {
            sampleNo = 1;
        }
    }

    /**
     * 空白字符串规范化为空。
     *
     * @param value 原值
     * @return 去空格后的值，空白返回 null
     */
    private String trimToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}

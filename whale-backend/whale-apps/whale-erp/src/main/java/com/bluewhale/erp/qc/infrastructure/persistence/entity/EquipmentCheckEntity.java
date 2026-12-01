package com.bluewhale.erp.qc.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDate;

/**
 * 设备点检记录实体，对应表 {@code erp_qc_equipment_check}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_qc_equipment_check")
public class EquipmentCheckEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 点检单号 */
    private String checkNo;

    /** 设备编码 */
    private String equipmentNo;

    /** 点检日期 */
    private LocalDate checkDate;

    /** 点检人 */
    private String checker;

    /** 点检结果 */
    private String result;

    /** 异常描述 */
    private String abnormalDesc;

    /** 备注 */
    private String remark;
}

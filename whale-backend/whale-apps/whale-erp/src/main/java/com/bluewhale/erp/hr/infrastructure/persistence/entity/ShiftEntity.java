package com.bluewhale.erp.hr.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;
import java.time.LocalTime;

/**
 * 考勤班次实体，对应表 {@code erp_hr_shift}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_hr_shift")
public class ShiftEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 班次编码 */
    private String shiftCode;

    /** 班次名称 */
    private String name;

    /** 上班时间 */
    private LocalTime startTime;

    /** 下班时间 */
    private LocalTime endTime;

    /** 标准工时 */
    private BigDecimal workHours;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;
}

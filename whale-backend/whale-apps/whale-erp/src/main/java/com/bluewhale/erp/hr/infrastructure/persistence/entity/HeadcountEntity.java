package com.bluewhale.erp.hr.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * 人力编制实体，对应表 {@code erp_hr_headcount}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_hr_headcount")
public class HeadcountEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 组织编码 */
    private String orgCode;

    /** 岗位名称 */
    private String position;

    /** 计划编制数 */
    private Integer plannedCount;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;
}

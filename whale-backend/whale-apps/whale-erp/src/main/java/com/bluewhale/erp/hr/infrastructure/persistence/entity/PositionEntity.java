package com.bluewhale.erp.hr.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * 岗位职级实体，对应表 {@code erp_hr_position}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_hr_position")
public class PositionEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 岗位编码 */
    private String positionCode;

    /** 岗位名称 */
    private String positionName;

    /** 职级 */
    private String jobLevel;

    /** 职级序列 */
    private String jobFamily;

    /** 所属组织编码 */
    private String orgCode;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;
}

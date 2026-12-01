package com.bluewhale.erp.hr.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDateTime;

/**
 * 组织历史版本实体，对应表 {@code erp_hr_org_history}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_hr_org_history")
public class OrgHistoryEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 组织编码 */
    private String orgCode;

    /** 变更类型 */
    private String changeType;

    /** 组织名称快照 */
    private String name;

    /** 上级组织编码快照 */
    private String parentCode;

    /** 负责人快照 */
    private String manager;

    /** 状态快照 */
    private String status;

    /** 备注快照 */
    private String remark;

    /** 变更时间 */
    private LocalDateTime changedAt;
}

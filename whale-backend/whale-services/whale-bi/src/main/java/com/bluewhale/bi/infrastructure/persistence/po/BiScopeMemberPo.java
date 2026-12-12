package com.bluewhale.bi.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * BI 数据集 CUSTOM 范围映射实体，对应表 {@code bi_scope_member}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("bi_scope_member")
public class BiScopeMemberPo extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 租户ID */
    private Long tenantId;

    /** 所属数据集ID */
    private Long datasetId;

    /** 主体类型：USER / DEPT */
    private String subjectType;

    /** 主体ID（用户ID或部门ID） */
    private Long subjectId;

    /** 允许访问的范围列取值 */
    private String scopeValue;

    /** 说明 */
    private String remark;
}

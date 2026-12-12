package com.bluewhale.bi.application.view;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * CUSTOM 范围映射视图（与前端契约字段一致）。
 *
 * @author BlueWhale
 */
@Data
public class ScopeMemberView {

    /** 主键 */
    private Long id;

    /** 所属数据集 */
    private Long datasetId;

    /** 主体类型：USER / DEPT */
    private String subjectType;

    /** 主体 ID */
    private Long subjectId;

    /** 允许访问的范围列取值 */
    private String scopeValue;

    /** 说明 */
    private String remark;

    /** 更新时间 */
    private LocalDateTime updateTime;
}

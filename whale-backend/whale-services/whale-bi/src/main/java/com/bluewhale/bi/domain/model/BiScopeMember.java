package com.bluewhale.bi.domain.model;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 数据集 CUSTOM 行级范围映射：一个「主体（用户/部门）」到「允许范围值」的授权条目。
 *
 * <p>取值域由数据集范围列决定（如客户 ID、仓库 ID、区域编码），因此映射按数据集隔离，
 * 不做全局主体表——同一用户在不同数据集上允许的值本来就不一样。</p>
 *
 * @author BlueWhale
 */
@Data
public class BiScopeMember {

    /** 主体类型：用户 */
    public static final String SUBJECT_USER = "USER";

    /** 主体类型：部门 */
    public static final String SUBJECT_DEPT = "DEPT";

    /** 主键 */
    private Long id;

    /** 所属数据集 ID */
    private Long datasetId;

    /** 主体类型：USER / DEPT */
    private String subjectType;

    /** 主体 ID（用户 ID 或部门 ID） */
    private Long subjectId;

    /** 允许访问的范围列取值 */
    private String scopeValue;

    /** 说明 */
    private String remark;

    /** 更新时间 */
    private LocalDateTime updateTime;
}

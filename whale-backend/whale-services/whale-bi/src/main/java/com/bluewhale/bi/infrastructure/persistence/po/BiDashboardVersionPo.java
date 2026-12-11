package com.bluewhale.bi.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDateTime;

/**
 * BI 大屏发布版本实体，对应表 {@code bi_dashboard_version}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("bi_dashboard_version")
public class BiDashboardVersionPo extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 租户ID */
    private Long tenantId;

    /** 所属大屏ID */
    private Long dashboardId;

    /** 版本号 */
    private Integer versionNo;

    /** 快照 JSON */
    private String snapshotJson;

    /** 发布人 */
    private Long publishedBy;

    /** 发布时间 */
    private LocalDateTime publishedAt;

    /** 发布备注 */
    private String remark;
}

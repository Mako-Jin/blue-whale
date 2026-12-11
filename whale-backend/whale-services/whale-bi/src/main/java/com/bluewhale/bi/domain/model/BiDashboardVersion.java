package com.bluewhale.bi.domain.model;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * BI 大屏发布版本快照（不可变）。
 *
 * <p>版本只增不改：回滚不修改历史快照，而是复制旧快照新建一个版本。</p>
 *
 * @author BlueWhale
 */
@Data
public class BiDashboardVersion {

    /** 主键 */
    private Long id;

    /** 所属大屏 ID */
    private Long dashboardId;

    /** 版本号（同一大屏内只增不复用） */
    private int versionNo;

    /** 快照 JSON：布局 + 图表 spec + 数据集字段快照 */
    private String snapshotJson;

    /** 发布人 */
    private Long publishedBy;

    /** 发布时间 */
    private LocalDateTime publishedAt;

    /** 发布备注 */
    private String remark;

    /** 创建时间 */
    private LocalDateTime createTime;
}

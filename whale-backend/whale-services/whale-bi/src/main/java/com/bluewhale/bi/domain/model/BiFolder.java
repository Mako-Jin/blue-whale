package com.bluewhale.bi.domain.model;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 目录树节点（对应表 {@code bi_folder}）。
 *
 * <p>目录只用于组织大屏，不做权限边界；父目录为 {@code 0} 表示根节点。</p>
 *
 * @author BlueWhale
 */
@Data
public class BiFolder {

    /** 主键 */
    private Long id;

    /** 租户ID */
    private Long tenantId;

    /** 父目录ID（0 表示根） */
    private long parentId;

    /** 目录编码（租户内唯一） */
    private String code;

    /** 目录名称 */
    private String name;

    /** 排序号 */
    private int sortNo;

    /** 行版本号 */
    private long version;

    /** 创建时间 */
    private LocalDateTime createTime;

    /** 更新时间 */
    private LocalDateTime updateTime;
}

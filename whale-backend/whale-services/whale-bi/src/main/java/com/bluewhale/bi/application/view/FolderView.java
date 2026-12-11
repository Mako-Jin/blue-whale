package com.bluewhale.bi.application.view;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 目录视图（平铺结构，前端按 parentId 组装树）。
 *
 * @author BlueWhale
 */
@Data
public class FolderView {

    /** 主键 */
    private Long id;

    /** 父目录ID（0 表示根） */
    private long parentId;

    /** 目录编码 */
    private String code;

    /** 目录名称 */
    private String name;

    /** 排序号 */
    private int sortNo;

    /** 行版本号 */
    private long version;

    /** 更新时间 */
    private LocalDateTime updateTime;
}

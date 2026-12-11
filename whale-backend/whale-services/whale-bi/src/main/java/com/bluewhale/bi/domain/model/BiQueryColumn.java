package com.bluewhale.bi.domain.model;

import lombok.Data;

/**
 * 查询结果列描述。
 *
 * @author BlueWhale
 */
@Data
public class BiQueryColumn {

    /** 列键（结果集列标签） */
    private String key;

    /** 列显示名 */
    private String label;

    /** 数据源列类型名（VARCHAR / DECIMAL / DATETIME 等） */
    private String type;
}

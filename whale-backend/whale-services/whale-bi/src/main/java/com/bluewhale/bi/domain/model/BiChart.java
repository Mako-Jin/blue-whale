package com.bluewhale.bi.domain.model;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * BI 图表定义（草稿态）。
 *
 * <p>图表只引用数据集与字段键，任何查询都由编译层重新拼装，图表本身不承载 SQL。</p>
 *
 * @author BlueWhale
 */
@Data
public class BiChart {

    /** 主键 */
    private Long id;

    /** 所属数据集 ID */
    private Long datasetId;

    /** 图表编码（租户内唯一） */
    private String code;

    /** 图表名称 */
    private String name;

    /** 图表类型编码 */
    private String chartType;

    /** 槽位配置 JSON */
    private String slotJson;

    /** 样式覆盖 JSON */
    private String styleJson;

    /** 默认过滤条件 JSON */
    private String filterJson;

    /** TOP N（空表示不限） */
    private Integer topN;

    /** 状态：1 启用 / 0 停用 */
    private int status;

    /** 说明 */
    private String description;

    /** 创建时间 */
    private LocalDateTime createTime;

    /** 更新时间 */
    private LocalDateTime updateTime;
}

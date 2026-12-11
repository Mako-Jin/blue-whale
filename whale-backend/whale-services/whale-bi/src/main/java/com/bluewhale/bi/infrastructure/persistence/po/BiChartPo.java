package com.bluewhale.bi.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * BI 图表实体，对应表 {@code bi_chart}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("bi_chart")
public class BiChartPo extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 租户ID */
    private Long tenantId;

    /** 所属数据集ID */
    private Long datasetId;

    /** 图表编码 */
    private String chartCode;

    /** 图表名称 */
    private String chartName;

    /** 图表类型 */
    private String chartType;

    /** 槽位配置 JSON */
    private String slotJson;

    /** 样式覆盖 JSON */
    private String styleJson;

    /** 默认过滤条件 JSON */
    private String filterJson;

    /** TOP N */
    private Integer topN;

    /** 状态：1 启用 / 0 停用 */
    private Integer status;

    /** 说明 */
    private String description;
}

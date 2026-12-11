package com.bluewhale.bi.domain.model;

import lombok.Data;

import java.util.List;

/**
 * 图表默认过滤条件（全部走参数绑定，不拼裸值）。
 *
 * @author BlueWhale
 */
@Data
public class ChartFilter {

    /** 数据集字段键 */
    private String field;

    /** 操作符：EQ / NE / GT / GTE / LT / LTE / IN / NOT_IN / LIKE / IS_NULL / IS_NOT_NULL */
    private String op;

    /** 过滤值（IN / NOT_IN 支持多个；IS_NULL / IS_NOT_NULL 忽略） */
    private List<String> values;
}

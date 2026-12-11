package com.bluewhale.bi.domain.model;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

/**
 * 查询结果（列定义 + 行数据）。
 *
 * <p>行数据按列顺序存放，避免每行一个 Map 带来的键重复开销；单元格值已转成
 * JSON 可序列化类型（二进制转为 Base64）。</p>
 *
 * @author BlueWhale
 */
@Data
public class BiQueryResult {

    /** 列定义 */
    private List<BiQueryColumn> columns = new ArrayList<>();

    /** 行数据（每行按列顺序） */
    private List<List<Object>> rows = new ArrayList<>();

    /** 耗时（毫秒） */
    private long costMs;

    /** 是否因行数上限被截断 */
    private boolean truncated;
}

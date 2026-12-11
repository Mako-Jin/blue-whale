package com.bluewhale.bi.application.view;

import lombok.Data;

import java.util.List;

/**
 * 数据集预览视图（与前端契约字段一致，最多 50 行）。
 *
 * @author BlueWhale
 */
@Data
public class PreviewView {

    /** 列定义 */
    private List<PreviewColumnView> columns;

    /** 行数据（每行按列顺序） */
    private List<List<Object>> rows;

    /** 本次返回行数 */
    private int total;

    /** 是否命中缓存（M0 未启用缓存，恒为 {@code false}） */
    private boolean cached;

    /** 查询耗时（毫秒） */
    private long costMs;
}

package com.bluewhale.bi.application.view;

import lombok.Data;

/**
 * 预览结果列视图（{@code format} 为可选展示格式，M0 尚未推断，返回 {@code null}）。
 *
 * @author BlueWhale
 */
@Data
public class PreviewColumnView {

    /** 列键 */
    private String key;

    /** 列显示名 */
    private String label;

    /** 数据源列类型名 */
    private String type;

    /** 展示格式（可选） */
    private String format;
}

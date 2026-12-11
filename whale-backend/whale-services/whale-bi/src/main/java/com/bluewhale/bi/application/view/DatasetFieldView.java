package com.bluewhale.bi.application.view;

import lombok.Data;

/**
 * 数据集字段视图（与前端契约字段一致）。
 *
 * <p>{@code type} 是数据源列类型名（VARCHAR / DECIMAL / DATETIME 等），
 * {@code role} 是字段角色（DIMENSION / MEASURE / TIME / DETAIL）。</p>
 *
 * @author BlueWhale
 */
@Data
public class DatasetFieldView {

    /** 字段键 */
    private String key;

    /** 字段显示名 */
    private String label;

    /** 数据源列类型名 */
    private String type;

    /** 字段角色 */
    private String role;
}

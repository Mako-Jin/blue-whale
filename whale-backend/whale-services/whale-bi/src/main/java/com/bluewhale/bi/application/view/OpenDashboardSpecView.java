package com.bluewhale.bi.application.view;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 已发布大屏 spec（开放 API 输出）。
 *
 * <p><b>脱敏</b>：只输出布局、图表 spec 与字段元数据，<b>不输出数据集 SQL</b>；
 * 外部系统取数走 {@code /bi/open/v1/query}，数据集 SQL 永不出服务。</p>
 *
 * @author BlueWhale
 */
@Data
public class OpenDashboardSpecView {

    /** 大屏编码 */
    private String code;

    /** 大屏名称 */
    private String name;

    /** 布局模式 */
    private String layoutMode;

    /** 设计稿宽 */
    private int designWidth;

    /** 设计稿高 */
    private int designHeight;

    /** 发布版本号 */
    private int versionNo;

    /** 发布时间 */
    private LocalDateTime publishedAt;

    /** 布局（组件坐标/样式） */
    private JsonNode layout;

    /** 图表 spec（按图表 ID 索引，不含 SQL） */
    private JsonNode charts;

    /** 数据集字段元数据（按数据集 ID 索引，不含 SQL） */
    private JsonNode datasets;
}

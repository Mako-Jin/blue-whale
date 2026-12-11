package com.bluewhale.bi.application.support;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 大屏组件（布局单元）。
 *
 * <p>{@code chartId} 用字符串承载：雪花主键超出 JS 安全整数范围，前端以字符串传递，
 * 落库前由服务端转成 {@code Long} 校验。</p>
 *
 * @author BlueWhale
 */
@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class DashboardComponent {

    /** 组件 ID（布局内唯一） */
    private String id;

    /** 组件类型：chart / text */
    private String type;

    /** 图表主键（字符串形式，chart 组件必填） */
    private String chartId;

    /** 左上角 X（CANVAS 为像素，GRID 为栅格列） */
    private int x;

    /** 左上角 Y（CANVAS 为像素，GRID 为栅格行） */
    private int y;

    /** 宽（CANVAS 为像素，GRID 为栅格列数） */
    private int w;

    /** 高（CANVAS 为像素，GRID 为栅格行数） */
    private int h;

    /** 层级（越大越靠上；显式声明 JSON 名，避免 Jackson 把 getZIndex 序列化成 zindex） */
    @JsonProperty("zIndex")
    private int zIndex;

    /** 是否锁定（锁定后编辑器禁止拖动与缩放） */
    private boolean locked;

    /** 组件标题（空表示使用图表标题） */
    private String title;

    /** 组件级样式（白名单 key，优先于主题） */
    private Map<String, Object> style = new LinkedHashMap<>();

    /** 文本组件属性（text / align / fontSize / color） */
    private Map<String, Object> props = new LinkedHashMap<>();
}

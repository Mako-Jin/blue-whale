package com.bluewhale.bi.application.support;

import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * 大屏布局校验与归一化。
 *
 * <p>编辑器提交的布局 JSON 在这里收敛为固定结构：组件数量、类型、坐标、层级、锁定、
 * 组件级样式全部走白名单；未知 key 直接丢弃，非法结构抛业务异常。归一化后的 JSON
 * 才允许落库，因此「前端多传什么就存什么」不会发生。</p>
 *
 * @author BlueWhale
 */
public final class DashboardLayoutSupport {

    /** 画布模式 */
    public static final String MODE_CANVAS = "CANVAS";

    /** 栅格模式 */
    public static final String MODE_GRID = "GRID";

    /** 单个大屏最多组件数 */
    public static final int MAX_COMPONENTS = 100;

    /** 默认主题编码 */
    private static final String DEFAULT_THEME = "default";

    /** 组件类型：图表 */
    private static final String TYPE_CHART = "chart";

    /** 组件类型：文本 */
    private static final String TYPE_TEXT = "text";

    /** 栅格列数 */
    private static final int GRID_COLUMNS = 12;

    /** 栅格最大行数 */
    private static final int GRID_MAX_ROWS = 400;

    /** 内置主题编码白名单（与前端 CSS token 主题一致） */
    private static final Set<String> THEME_CODES = Set.of("default", "dark", "tech", "light");

    /** 十六进制颜色 */
    private static final Pattern HEX_COLOR = Pattern.compile("^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$");

    /** rgb()/rgba() 颜色 */
    private static final Pattern RGB_COLOR = Pattern.compile(
            "^rgba?\\(\\s*\\d{1,3}\\s*,\\s*\\d{1,3}\\s*,\\s*\\d{1,3}\\s*(,\\s*(0|1|0?\\.\\d+)\\s*)?\\)$");

    /** 组件 ID */
    private static final Pattern COMPONENT_ID = Pattern.compile("^[A-Za-z0-9_-]{1,64}$");

    /** 图表主键（雪花 ID 最长 19 位） */
    private static final Pattern CHART_ID = Pattern.compile("^\\d{1,19}$");

    /** 组件级样式白名单 */
    private static final Set<String> STYLE_KEYS = Set.of(
            "background", "titleColor", "borderColor", "borderRadius", "padding",
            "fontSize", "opacity", "showTitle");

    /** 文本组件属性白名单 */
    private static final Set<String> TEXT_PROP_KEYS = Set.of("text", "align", "fontSize", "color");

    /** 布局解析器（忽略未知字段，归一化只认白名单） */
    private static final ObjectMapper MAPPER = new ObjectMapper()
            .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private DashboardLayoutSupport() {
    }

    /**
     * 构造空布局。
     *
     * @return 空布局
     */
    public static DashboardLayout empty() {
        DashboardLayout layout = new DashboardLayout();
        layout.setThemeCode(DEFAULT_THEME);
        layout.setComponents(new ArrayList<>());
        return layout;
    }

    /**
     * 解析并校验布局 JSON。
     *
     * @param layoutJson 布局 JSON（空表示空布局）
     * @param layoutMode 布局模式
     * @param designWidth 设计稿宽
     * @param designHeight 设计稿高
     * @return 归一化布局
     * @throws com.bluewhale.common.core.exception.BizException 布局非法
     */
    public static DashboardLayout normalize(String layoutJson, String layoutMode,
                                            int designWidth, int designHeight) {
        DashboardLayout layout = parse(layoutJson);
        String mode = MODE_GRID.equalsIgnoreCase(layoutMode) ? MODE_GRID : MODE_CANVAS;
        String themeCode = layout.getThemeCode() == null ? "" : layout.getThemeCode().trim().toLowerCase(Locale.ROOT);
        layout.setThemeCode(THEME_CODES.contains(themeCode) ? themeCode : DEFAULT_THEME);
        layout.setBackground(normalizeBackground(layout.getBackground()));
        List<DashboardComponent> components = layout.getComponents() == null
                ? new ArrayList<>() : layout.getComponents();
        if (components.size() > MAX_COMPONENTS) {
            throw invalid("组件数量最多 " + MAX_COMPONENTS + " 个");
        }
        List<DashboardComponent> normalized = new ArrayList<>(components.size());
        Set<String> ids = new HashSet<>();
        for (int index = 0; index < components.size(); index++) {
            normalized.add(normalizeComponent(components.get(index), index, mode, designWidth, designHeight, ids));
        }
        layout.setComponents(normalized);
        return layout;
    }

    /**
     * 序列化归一化布局。
     *
     * @param layout 布局
     * @return JSON 文本
     */
    public static String write(DashboardLayout layout) {
        try {
            return MAPPER.writeValueAsString(layout);
        } catch (JsonProcessingException exception) {
            throw invalid(exception.getOriginalMessage());
        }
    }

    /**
     * 读取布局 JSON（发布快照渲染时使用，结构已归一化）。
     *
     * @param layoutJson 布局 JSON
     * @return 布局
     */
    public static DashboardLayout read(String layoutJson) {
        return parse(layoutJson);
    }

    /**
     * 提取组件引用的图表主键。
     *
     * @param component 组件
     * @return 图表主键；文本组件返回 {@code null}
     */
    public static Long chartIdOf(DashboardComponent component) {
        if (component == null || component.getChartId() == null || component.getChartId().isBlank()) {
            return null;
        }
        return Long.parseLong(component.getChartId());
    }

    /**
     * 解析布局 JSON。
     *
     * @param layoutJson 布局 JSON
     * @return 布局（空输入返回空布局）
     */
    private static DashboardLayout parse(String layoutJson) {
        if (layoutJson == null || layoutJson.isBlank()) {
            return empty();
        }
        try {
            DashboardLayout layout = MAPPER.readValue(layoutJson, DashboardLayout.class);
            return layout == null ? empty() : layout;
        } catch (JsonProcessingException exception) {
            throw invalid(exception.getOriginalMessage());
        }
    }

    /**
     * 归一化画布背景。
     *
     * @param background 原始背景
     * @return 合法背景或 {@code null}
     */
    private static String normalizeBackground(String background) {
        if (background == null || background.isBlank()) {
            return null;
        }
        String color = background.trim();
        if (!isColor(color)) {
            throw invalid("画布背景必须是十六进制或 rgb/rgba 颜色");
        }
        return color;
    }

    /**
     * 归一化单个组件。
     *
     * @param component 原始组件
     * @param index 序号（用于生成默认 ID / 层级）
     * @param mode 布局模式
     * @param designWidth 设计稿宽
     * @param designHeight 设计稿高
     * @param ids 已出现的组件 ID
     * @return 归一化组件
     */
    private static DashboardComponent normalizeComponent(DashboardComponent component, int index, String mode,
                                                         int designWidth, int designHeight, Set<String> ids) {
        if (component == null) {
            throw invalid("第 " + (index + 1) + " 个组件为空");
        }
        DashboardComponent target = new DashboardComponent();
        String id = requireId(component.getId(), index, ids);
        target.setId(id);
        String type = applyType(component, id, target);
        target.setTitle(normalizeTitle(component.getTitle(), id));
        validateGeometry(id, component, mode, designWidth, designHeight, target);
        target.setLocked(component.isLocked());
        target.setZIndex(clampZIndex(component.getZIndex(), index));
        target.setStyle(normalizeStyle(component.getStyle()));
        target.setProps(TYPE_TEXT.equals(type) ? normalizeTextProps(id, component.getProps())
                : new LinkedHashMap<>());
        return target;
    }

    /**
     * 归一化组件 ID（缺失时按序号生成，重复即拒绝）。
     *
     * @param rawId 原始 ID
     * @param index 序号
     * @param ids 已出现的组件 ID
     * @return 合法 ID
     */
    private static String requireId(String rawId, int index, Set<String> ids) {
        String id = rawId == null || rawId.isBlank() ? "c" + (index + 1) : rawId.trim();
        if (!COMPONENT_ID.matcher(id).matches()) {
            throw invalid("组件 ID 非法：" + id);
        }
        if (!ids.add(id)) {
            throw invalid("组件 ID 重复：" + id);
        }
        return id;
    }

    /**
     * 校验并写入组件类型。
     *
     * @param source 原始组件
     * @param id 组件 ID
     * @param target 归一化组件
     * @return 归一化类型
     */
    private static String applyType(DashboardComponent source, String id, DashboardComponent target) {
        String type = source.getType() == null ? "" : source.getType().trim().toLowerCase(Locale.ROOT);
        if (TYPE_CHART.equals(type)) {
            String chartId = source.getChartId() == null ? "" : source.getChartId().trim();
            if (!CHART_ID.matcher(chartId).matches() || Long.parseLong(chartId) <= 0) {
                throw invalid("组件 " + id + " 的图表 ID 非法");
            }
            target.setType(TYPE_CHART);
            target.setChartId(chartId);
            return TYPE_CHART;
        }
        if (TYPE_TEXT.equals(type)) {
            target.setType(TYPE_TEXT);
            target.setChartId(null);
            return TYPE_TEXT;
        }
        throw invalid("组件 " + id + " 的类型不支持：" + type);
    }

    /**
     * 归一化组件标题。
     *
     * @param title 原始标题
     * @param id 组件 ID
     * @return 标题或 {@code null}
     */
    private static String normalizeTitle(String title, String id) {
        if (title == null) {
            return null;
        }
        if (title.length() > 128) {
            throw invalid("组件 " + id + " 的标题最多 128 个字符");
        }
        return title.trim();
    }

    /**
     * 校验并写入坐标（CANVAS 像素 / GRID 栅格）。
     *
     * @param id 组件 ID
     * @param source 原始组件
     * @param mode 布局模式
     * @param designWidth 设计稿宽
     * @param designHeight 设计稿高
     * @param target 归一化组件
     */
    private static void validateGeometry(String id, DashboardComponent source, String mode,
                                         int designWidth, int designHeight, DashboardComponent target) {
        if (MODE_GRID.equals(mode)) {
            validateGrid(id, source);
        } else {
            validateCanvas(id, source, designWidth, designHeight);
        }
        target.setX(source.getX());
        target.setY(source.getY());
        target.setW(source.getW());
        target.setH(source.getH());
    }

    /**
     * 校验栅格坐标（12 列）。
     *
     * @param id 组件 ID
     * @param source 原始组件
     */
    private static void validateGrid(String id, DashboardComponent source) {
        int x = source.getX();
        int y = source.getY();
        int w = source.getW();
        int h = source.getH();
        if (x < 0 || x >= GRID_COLUMNS || w < 1 || w > GRID_COLUMNS || x + w > GRID_COLUMNS) {
            throw invalid("组件 " + id + " 的栅格列非法（x 0-11、w 1-12、x+w≤12）");
        }
        if (y < 0 || h < 1 || y + h > GRID_MAX_ROWS) {
            throw invalid("组件 " + id + " 的栅格行非法（y≥0、h≥1、y+h≤400）");
        }
    }

    /**
     * 校验画布坐标（像素）。
     *
     * @param id 组件 ID
     * @param source 原始组件
     * @param designWidth 设计稿宽
     * @param designHeight 设计稿高
     */
    private static void validateCanvas(String id, DashboardComponent source, int designWidth, int designHeight) {
        int x = source.getX();
        int y = source.getY();
        int w = source.getW();
        int h = source.getH();
        if (x < 0 || y < 0 || w < 40 || h < 40) {
            throw invalid("组件 " + id + " 的坐标非法（x/y≥0、宽高≥40）");
        }
        if (x + w > designWidth || y + h > designHeight) {
            throw invalid("组件 " + id + " 超出设计稿范围");
        }
    }

    /**
     * 归一化组件级样式（白名单 key + 值域校验，非法值丢弃）。
     *
     * @param style 原始样式
     * @return 归一化样式
     */
    private static Map<String, Object> normalizeStyle(Map<String, Object> style) {
        Map<String, Object> result = new LinkedHashMap<>();
        if (style == null) {
            return result;
        }
        for (Map.Entry<String, Object> entry : style.entrySet()) {
            if (STYLE_KEYS.contains(entry.getKey())) {
                applyStyle(result, entry.getKey(), entry.getValue());
            }
        }
        return result;
    }

    /**
     * 写入单个白名单样式项（非法值丢弃）。
     *
     * @param result 归一化样式
     * @param key 样式 key
     * @param value 原始值
     */
    private static void applyStyle(Map<String, Object> result, String key, Object value) {
        switch (key) {
            case "background", "titleColor", "borderColor" -> putColor(result, key, value);
            case "borderRadius", "padding" -> putInt(result, key, value, 0, 64);
            case "fontSize" -> putInt(result, key, value, 8, 72);
            case "opacity" -> {
                if (value instanceof Number number && number.doubleValue() >= 0 && number.doubleValue() <= 1) {
                    result.put(key, number.doubleValue());
                }
            }
            case "showTitle" -> {
                if (value instanceof Boolean flag) {
                    result.put(key, flag);
                }
            }
            default -> {
                // 白名单外的 key 不会进入本方法
            }
        }
    }

    /**
     * 归一化文本组件属性（只允许纯文本 + 对齐/字号/颜色）。
     *
     * @param id 组件 ID
     * @param props 原始属性
     * @return 归一化属性
     */
    private static Map<String, Object> normalizeTextProps(String id, Map<String, Object> props) {
        Map<String, Object> result = new LinkedHashMap<>();
        if (props == null) {
            return result;
        }
        for (Map.Entry<String, Object> entry : props.entrySet()) {
            if (TEXT_PROP_KEYS.contains(entry.getKey())) {
                applyTextProp(result, id, entry.getKey(), entry.getValue());
            }
        }
        return result;
    }

    /**
     * 写入单个白名单文本属性。
     *
     * @param result 归一化属性
     * @param id 组件 ID
     * @param key 属性 key
     * @param value 原始值
     */
    private static void applyTextProp(Map<String, Object> result, String id, String key, Object value) {
        switch (key) {
            case "text" -> {
                if (value instanceof String text) {
                    if (text.length() > 2000) {
                        throw invalid("组件 " + id + " 的文本最多 2000 个字符");
                    }
                    result.put(key, text);
                }
            }
            case "align" -> {
                if (value instanceof String align
                        && ("left".equals(align) || "center".equals(align) || "right".equals(align))) {
                    result.put(key, align);
                }
            }
            case "fontSize" -> putInt(result, "fontSize", value, 8, 72);
            case "color" -> putColor(result, "color", value);
            default -> {
                // 白名单外的 key 不会进入本方法
            }
        }
    }

    /**
     * 写入颜色值（非法值丢弃）。
     *
     * @param result 归一化容器
     * @param key 样式 key
     * @param value 原始值
     */
    private static void putColor(Map<String, Object> result, String key, Object value) {
        if (value instanceof String text && isColor(text.trim())) {
            result.put(key, text.trim());
        }
    }

    /**
     * 写入整数值（非数值或越界丢弃）。
     *
     * @param result 归一化容器
     * @param key 样式 key
     * @param value 原始值
     * @param min 最小值
     * @param max 最大值
     */
    private static void putInt(Map<String, Object> result, String key, Object value, int min, int max) {
        Integer number = toInt(value, min, max);
        if (number != null) {
            result.put(key, number);
        }
    }

    /**
     * 层级收敛到 0-9999。
     *
     * @param zIndex 原始层级
     * @param fallback 缺省层级
     * @return 合法层级
     */
    private static int clampZIndex(int zIndex, int fallback) {
        int value = zIndex == 0 ? fallback : zIndex;
        if (value < 0 || value > 9999) {
            throw invalid("组件层级必须在 0-9999 之间");
        }
        return value;
    }

    /**
     * 颜色白名单判断（十六进制或 rgb/rgba）。
     *
     * @param color 颜色文本
     * @return 合法返回 {@code true}
     */
    private static boolean isColor(String color) {
        return HEX_COLOR.matcher(color).matches() || RGB_COLOR.matcher(color).matches();
    }

    /**
     * 数值收敛（非数值或越界返回 {@code null}）。
     *
     * @param value 原始值
     * @param min 最小值
     * @param max 最大值
     * @return 合法整数或 {@code null}
     */
    private static Integer toInt(Object value, int min, int max) {
        if (!(value instanceof Number number)) {
            return null;
        }
        int result = number.intValue();
        return result < min || result > max ? null : result;
    }

    /**
     * 构造布局非法异常。
     *
     * @param detail 说明
     * @return 业务异常
     */
    private static com.bluewhale.common.core.exception.BizException invalid(String detail) {
        return BiErrorCode.exception(BiErrorCode.DASHBOARD_LAYOUT_INVALID, detail);
    }
}

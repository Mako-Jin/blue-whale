package com.bluewhale.bi.application.support;

import com.bluewhale.common.core.exception.BizException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 大屏布局校验单测（M2 编辑器写入口）。
 *
 * @author BlueWhale
 */
class DashboardLayoutSupportTest {

    @Test
    @DisplayName("合法画布布局归一化：主题/背景/组件样式白名单生效")
    void shouldNormalizeCanvasLayout() {
        String json = """
                {
                  "themeCode": "tech",
                  "background": "#0b1a33",
                  "components": [
                    {"id": "c1", "type": "chart", "chartId": "1900000000000000001",
                     "x": 40, "y": 40, "w": 600, "h": 320, "zIndex": 2, "locked": true,
                     "title": " 月度销售 ",
                     "style": {"background": "#0f2440", "borderRadius": 8, "danger": "x"}}
                  ]
                }
                """;

        DashboardLayout layout = DashboardLayoutSupport.normalize(json, "CANVAS", 1920, 1080);

        assertEquals("tech", layout.getThemeCode());
        assertEquals("#0b1a33", layout.getBackground());
        assertEquals(1, layout.getComponents().size());
        DashboardComponent component = layout.getComponents().get(0);
        assertEquals("chart", component.getType());
        assertEquals("1900000000000000001", component.getChartId());
        assertEquals("月度销售", component.getTitle());
        assertTrue(component.isLocked());
        assertEquals(2, component.getZIndex());
        assertEquals("#0f2440", component.getStyle().get("background"));
        assertEquals(8, component.getStyle().get("borderRadius"));
        assertFalse(component.getStyle().containsKey("danger"));
        // JSON 契约必须是 zIndex（Jackson 默认会把 getZIndex 写成 zindex，前端读到 0）
        assertTrue(DashboardLayoutSupport.write(layout).contains("\"zIndex\":2"));
    }

    @Test
    @DisplayName("未知主题回落默认主题，空布局可直接落库")
    void shouldFallbackTheme() {
        DashboardLayout layout = DashboardLayoutSupport.normalize("{\"themeCode\":\"unknown\"}", "CANVAS", 1920, 1080);
        assertEquals("default", layout.getThemeCode());
        assertTrue(layout.getComponents().isEmpty());
    }

    @Test
    @DisplayName("组件 ID 重复直接拒绝")
    void shouldRejectDuplicateComponentId() {
        String json = """
                {"components": [
                  {"id": "c1", "type": "text", "x": 0, "y": 0, "w": 200, "h": 60},
                  {"id": "c1", "type": "text", "x": 0, "y": 100, "w": 200, "h": 60}
                ]}
                """;
        assertThrows(BizException.class,
                () -> DashboardLayoutSupport.normalize(json, "CANVAS", 1920, 1080));
    }

    @Test
    @DisplayName("图表组件必须携带合法 chartId")
    void shouldRejectInvalidChartId() {
        String json = """
                {"components": [{"id": "c1", "type": "chart", "chartId": "abc",
                  "x": 0, "y": 0, "w": 400, "h": 300}]}
                """;
        assertThrows(BizException.class,
                () -> DashboardLayoutSupport.normalize(json, "CANVAS", 1920, 1080));
    }

    @Test
    @DisplayName("画布越界组件被拒绝")
    void shouldRejectCanvasOverflow() {
        String json = """
                {"components": [{"id": "c1", "type": "chart", "chartId": "1",
                  "x": 1900, "y": 0, "w": 400, "h": 300}]}
                """;
        assertThrows(BizException.class,
                () -> DashboardLayoutSupport.normalize(json, "CANVAS", 1920, 1080));
    }

    @Test
    @DisplayName("栅格布局按 12 列校验，文本属性只保留白名单")
    void shouldNormalizeGridLayout() {
        String json = """
                {"components": [{"id": "c1", "type": "text", "x": 6, "y": 0, "w": 6, "h": 4,
                  "props": {"text": "今日经营", "align": "center", "fontSize": 20, "html": "<b>x</b>"}}]}
                """;

        DashboardLayout layout = DashboardLayoutSupport.normalize(json, "GRID", 1920, 1080);

        DashboardComponent component = layout.getComponents().get(0);
        assertEquals("text", component.getType());
        assertNull(component.getChartId());
        assertEquals("今日经营", component.getProps().get("text"));
        assertEquals("center", component.getProps().get("align"));
        assertEquals(20, component.getProps().get("fontSize"));
        assertFalse(component.getProps().containsKey("html"));
    }

    @Test
    @DisplayName("栅格越界（x+w>12）被拒绝")
    void shouldRejectGridOverflow() {
        String json = """
                {"components": [{"id": "c1", "type": "text", "x": 8, "y": 0, "w": 6, "h": 4}]}
                """;
        assertThrows(BizException.class,
                () -> DashboardLayoutSupport.normalize(json, "GRID", 1920, 1080));
    }
}

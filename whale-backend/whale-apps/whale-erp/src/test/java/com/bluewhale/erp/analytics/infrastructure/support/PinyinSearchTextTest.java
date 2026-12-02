package com.bluewhale.erp.analytics.infrastructure.support;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

/**
 * 中文检索串生成单元测试。
 *
 * @author BlueWhale
 */
class PinyinSearchTextTest {

    @Test
    @DisplayName("中文转换为全拼与首字母串")
    void shouldConvertChineseToPinyin() {
        assertEquals("xiao shou ri bao xsrb", PinyinSearchText.toSearchText("销售日报"));
    }

    @Test
    @DisplayName("中英混排保留字母并拼接首字母")
    void shouldHandleMixedText() {
        assertEquals("rpt xiao shou xs", PinyinSearchText.toSearchText("RPT销售"));
    }

    @Test
    @DisplayName("空文本返回 null")
    void shouldReturnNullForBlank() {
        assertNull(PinyinSearchText.toSearchText(null));
        assertNull(PinyinSearchText.toSearchText("  "));
    }
}

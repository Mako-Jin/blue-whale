package com.bluewhale.i18n.support;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Locale;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

/**
 * {@link I18nLocales} 单元测试：BCP-47 与 JDK Locale 两种写法统一归一到存储键。
 *
 * @author BlueWhale
 */
class I18nLocalesTest {

    @Test
    @DisplayName("字符串标签：zh-CN / zh_CN / en / en-US 归一化，未知语言返回 null")
    void normalizeStringTag() {
        assertEquals("zh_CN", I18nLocales.toKey("zh-CN"));
        assertEquals("zh_CN", I18nLocales.toKey("zh_CN"));
        assertEquals("en_US", I18nLocales.toKey("en-US"));
        assertEquals("en_US", I18nLocales.toKey("en"));
        assertEquals("en_US", I18nLocales.toKey("en-GB"));
        assertNull(I18nLocales.toKey("fr-FR"));
        assertNull(I18nLocales.toKey(""));
        assertNull(I18nLocales.toKey((String) null));
    }

    @Test
    @DisplayName("Locale 对象：en / en_US 都归一到 en_US，null 回落到 zh_CN")
    void normalizeLocale() {
        assertEquals("en_US", I18nLocales.toKey(Locale.ENGLISH));
        assertEquals("en_US", I18nLocales.toKey(Locale.US));
        assertEquals("zh_CN", I18nLocales.toKey(Locale.SIMPLIFIED_CHINESE));
        assertEquals(I18nLocales.DEFAULT_KEY, I18nLocales.toKey((Locale) null));
    }

    @Test
    @DisplayName("存储键还原 Locale：en_US → en-US，未知键回落中文")
    void toLocale() {
        assertEquals("en", I18nLocales.toLocale("en_US").getLanguage());
        assertEquals("zh", I18nLocales.toLocale("zh-CN").getLanguage());
        assertEquals("zh", I18nLocales.toLocale("fr-FR").getLanguage());
    }
}

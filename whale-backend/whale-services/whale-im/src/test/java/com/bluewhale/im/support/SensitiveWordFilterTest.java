package com.bluewhale.im.support;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.im.config.ImSecurityProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link SensitiveWordFilter} 单元测试：命中拒绝、大小写不敏感、类型与开关边界。
 *
 * @author BlueWhale
 */
class SensitiveWordFilterTest {

    private final ImSecurityProperties properties = new ImSecurityProperties();

    private final SensitiveWordFilter filter = new SensitiveWordFilter(properties);

    /**
     * 配置两个词条，其中一个为空白，用于验证归一化。
     */
    @BeforeEach
    void setUp() {
        properties.setSensitiveWords(List.of("BadWord", "  "));
        filter.init();
    }

    @Test
    @DisplayName("文本命中敏感词：拒绝发送")
    void shouldRejectHit() {
        assertThrows(BizException.class, () -> filter.check("TEXT", "这里有 badword 出现"));
    }

    @Test
    @DisplayName("Markdown 命中敏感词：同样拒绝")
    void shouldRejectMarkdownHit() {
        assertThrows(BizException.class, () -> filter.check("MARKDOWN", "**BADWORD**"));
    }

    @Test
    @DisplayName("非文本类型不参与匹配")
    void shouldIgnoreNonTextTypes() {
        assertDoesNotThrow(() -> filter.check("IMAGE", "{\"fileId\":\"badword\"}"));
        assertDoesNotThrow(() -> filter.check("FILE", "badword"));
    }

    @Test
    @DisplayName("关闭开关后不拦截")
    void shouldSkipWhenDisabled() {
        properties.setSensitiveWordEnabled(false);

        assertDoesNotThrow(() -> filter.check("TEXT", "badword"));
    }

    @Test
    @DisplayName("未命中或空白词库时放行")
    void shouldAllowCleanContent() {
        assertDoesNotThrow(() -> filter.check("TEXT", "今天天气不错"));

        properties.setSensitiveWords(List.of());
        filter.init();
        assertDoesNotThrow(() -> filter.check("TEXT", "badword"));
    }
}

package com.bluewhale.message.support;

import com.baomidou.mybatisplus.core.conditions.Wrapper;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.message.mapper.MessageTemplateMapper;
import com.bluewhale.message.po.MessageTemplatePo;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link MessageTemplateLookup} 模板召回回落口径单元测试。
 *
 * <p>四种组合的命中顺序：当前租户+目标语言 → 当前租户+默认语言 →
 * 平台租户+目标语言 → 平台租户+默认语言。</p>
 *
 * @author BlueWhale
 */
class MessageTemplateLookupTest {

    private final MessageTemplateMapper templateMapper = mock(MessageTemplateMapper.class);

    private final MessageTemplateLookup lookup = new MessageTemplateLookup(templateMapper);

    /**
     * 清理租户上下文，避免跨用例串租户。
     */
    @AfterEach
    void clearTenant() {
        TenantContext.clear();
    }

    @Test
    @DisplayName("当前租户命中目标语言，只查一次")
    void shouldHitCurrentTenantAndLocale() {
        MessageTemplatePo english = template("en-US");
        TenantContext.set(2L);
        when(templateMapper.selectOne(any(Wrapper.class))).thenReturn(english);

        assertEquals(english, lookup.find("SYSTEM_NOTICE", "en-US"));
        verify(templateMapper, times(1)).selectOne(any(Wrapper.class));
    }

    @Test
    @DisplayName("目标语言缺译文时回落当前租户默认语言")
    void shouldFallbackToDefaultLocale() {
        MessageTemplatePo chinese = template("zh-CN");
        TenantContext.set(2L);
        when(templateMapper.selectOne(any(Wrapper.class))).thenReturn(null, chinese);

        assertEquals(chinese, lookup.find("SYSTEM_NOTICE", "en-US"));
        verify(templateMapper, times(2)).selectOne(any(Wrapper.class));
    }

    @Test
    @DisplayName("业务租户没配模板时回落平台租户，并还原租户上下文")
    void shouldFallbackToPlatformTenant() {
        MessageTemplatePo platform = template("zh-CN");
        TenantContext.set(2L);
        when(templateMapper.selectOne(any(Wrapper.class))).thenReturn(null, null, null, platform);

        assertEquals(platform, lookup.find("SYSTEM_NOTICE", "en-US"));
        assertEquals(2L, TenantContext.get());
    }

    @Test
    @DisplayName("四种组合都没有时返回 null；require 抛业务异常")
    void shouldReturnNullWhenAllMiss() {
        TenantContext.set(1L);
        when(templateMapper.selectOne(any(Wrapper.class))).thenReturn(null);

        assertNull(lookup.find("SYSTEM_NOTICE", "en-US"));
        BizException error = assertThrows(BizException.class,
                () -> lookup.require("SYSTEM_NOTICE", "en-US"));
        assertEquals("message.template.not-found", error.getMessageKey());
    }

    @Test
    @DisplayName("编码为空不查库，require 返回 null")
    void shouldSkipBlankCode() {
        assertNull(lookup.find(null, "zh-CN"));
        assertNull(lookup.require(" ", "zh-CN"));
        verify(templateMapper, never()).selectOne(any(Wrapper.class));
    }

    /**
     * 构造指定语言的模板。
     *
     * @param locale 模板语言
     * @return 模板实体
     */
    private static MessageTemplatePo template(String locale) {
        MessageTemplatePo template = new MessageTemplatePo();
        template.setTemplateCode("SYSTEM_NOTICE");
        template.setLocale(locale);
        template.setTitleTemplate("通知");
        template.setContentTemplate("内容");
        template.setStatus(1);
        return template;
    }
}

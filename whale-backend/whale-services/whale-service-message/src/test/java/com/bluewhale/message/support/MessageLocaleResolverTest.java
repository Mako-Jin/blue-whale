package com.bluewhale.message.support;

import com.bluewhale.message.config.MessageLocaleProperties;
import com.bluewhale.message.dto.MessageRecipient;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link MessageLocaleResolver} 语言解析口径单元测试。
 *
 * @author BlueWhale
 */
class MessageLocaleResolverTest {

    private final MessageLocaleProperties properties = new MessageLocaleProperties();

    private final AuthUserLocaleClient client = mock(AuthUserLocaleClient.class);

    private final MessageLocaleResolver resolver = new MessageLocaleResolver(properties, client);

    @Test
    @DisplayName("非法语言标签当作未指定，不拒绝发送")
    void shouldIgnoreUnsupportedExplicitLocale() {
        assertNull(resolver.explicitLocale("fr-FR"));
        assertNull(resolver.explicitLocale("  "));
        assertEquals("en-US", resolver.explicitLocale("en"));
    }

    @Test
    @DisplayName("请求显式语言覆盖所有接收人")
    void shouldApplyExplicitLocaleToAll() {
        List<MessageRecipient> recipients = List.of(recipient(11L), recipient(12L));

        resolver.fill(recipients, "en-US", 1L);

        assertEquals("en-US", recipients.get(0).getLocale());
        assertEquals("en-US", recipients.get(1).getLocale());
        verify(client, never()).resolveBatch(any(), anyList());
    }

    @Test
    @DisplayName("按用户配置逐人给语言，查不到或没有用户ID回落默认")
    void shouldFillPerRecipientLocale() {
        when(client.resolveBatch(1L, List.of(11L, 12L, 13L)))
                .thenReturn(Map.of(11L, "en-US", 12L, "zh-CN"));
        MessageRecipient withoutUserId = new MessageRecipient();
        withoutUserId.setEmail("anon@example.com");
        List<MessageRecipient> recipients = List.of(recipient(11L), recipient(12L), recipient(13L), withoutUserId);

        resolver.fill(recipients, null, 1L);

        assertEquals("en-US", recipients.get(0).getLocale());
        assertEquals("zh-CN", recipients.get(1).getLocale());
        assertEquals("zh-CN", recipients.get(2).getLocale());
        assertEquals("zh-CN", withoutUserId.getLocale());
    }

    @Test
    @DisplayName("关闭语言解析后一律默认语言，不调 auth")
    void shouldUseDefaultWhenDisabled() {
        properties.setEnabled(false);
        List<MessageRecipient> recipients = List.of(recipient(11L));

        resolver.fill(recipients, null, 1L);

        assertEquals("zh-CN", recipients.get(0).getLocale());
        verify(client, never()).resolveBatch(any(), anyList());
    }

    @Test
    @DisplayName("全员同语言时记录层用该语言，混合语言回落默认")
    void shouldDecideRecordLocale() {
        assertEquals("en-US", resolver.recordLocale("en-US", List.of(recipient(11L))));

        List<MessageRecipient> english = List.of(recipient(11L), recipient(12L));
        english.forEach(item -> item.setLocale("en-US"));
        assertEquals("en-US", resolver.recordLocale(null, english));

        List<MessageRecipient> mixed = List.of(recipient(11L), recipient(12L));
        mixed.get(0).setLocale("zh-CN");
        mixed.get(1).setLocale("en-US");
        assertEquals("zh-CN", resolver.recordLocale(null, mixed));

        assertEquals("zh-CN", resolver.recordLocale(null, List.of()));
    }

    @Test
    @DisplayName("按语言分组保持首次出现顺序，空语言归默认")
    void shouldGroupByLocale() {
        MessageRecipient first = recipient(11L);
        first.setLocale("en-US");
        MessageRecipient second = recipient(12L);
        MessageRecipient third = recipient(13L);
        third.setLocale("en-US");

        Map<String, List<MessageRecipient>> groups = resolver.groupByLocale(List.of(first, second, third));

        assertEquals(List.of("en-US", "zh-CN"), List.copyOf(groups.keySet()));
        assertEquals(List.of(first, third), groups.get("en-US"));
        assertEquals(List.of(second), groups.get("zh-CN"));
    }

    /**
     * 构造仅带用户ID的接收人。
     *
     * @param userId 用户ID
     * @return 接收人
     */
    private static MessageRecipient recipient(Long userId) {
        MessageRecipient recipient = new MessageRecipient();
        recipient.setUserId(userId);
        return recipient;
    }
}

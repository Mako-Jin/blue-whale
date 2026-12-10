package com.bluewhale.mail.support;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 邮件地址工具测试：去重保序、空值归一与域名边界。
 *
 * @author BlueWhale
 */
class MailAddressUtilsTest {

    @Test
    @DisplayName("join 去重保序并统一小写")
    void shouldJoinDeduplicatedInOrder() {
        String joined = MailAddressUtils.join(List.of(" B@Example.com ", "a@example.com", "b@example.com", " "));
        assertEquals("b@example.com,a@example.com", joined);
    }

    @Test
    @DisplayName("join 空列表与全空白返回 null")
    void shouldReturnNullForEmptyOrBlankList() {
        assertNull(MailAddressUtils.join(null));
        assertNull(MailAddressUtils.join(List.of()));
        assertNull(MailAddressUtils.join(List.of("  ")));
    }

    @Test
    @DisplayName("split 去空白并忽略空段")
    void shouldSplitAndTrim() {
        assertEquals(List.of("a@example.com", "b@example.com"),
                MailAddressUtils.split(" a@example.com, ,b@example.com "));
        assertTrue(MailAddressUtils.split(null).isEmpty());
        assertTrue(MailAddressUtils.split("  ").isEmpty());
    }

    @Test
    @DisplayName("domainOf 处理无 @、首尾 @ 与大小写")
    void shouldExtractDomain() {
        assertEquals("example.com", MailAddressUtils.domainOf("User@Example.COM"));
        assertNull(MailAddressUtils.domainOf("user.example.com"));
        assertNull(MailAddressUtils.domainOf("@example.com"));
        assertNull(MailAddressUtils.domainOf("user@"));
        assertNull(MailAddressUtils.domainOf(null));
    }

    @Test
    @DisplayName("normalize 去空白转小写")
    void shouldNormalizeEmail() {
        assertEquals("user@example.com", MailAddressUtils.normalize(" User@Example.COM "));
        assertNull(MailAddressUtils.normalize(null));
    }
}

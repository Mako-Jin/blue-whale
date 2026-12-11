package com.bluewhale.mail.enums;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 文件夹类型测试：多服务商别名、层级末段识别与顶层判定。
 *
 * @author BlueWhale
 */
class MailFolderTypeTest {

    @Test
    @DisplayName("按层级末段识别系统文件夹别名")
    void shouldResolveAliasesByLeafSegment() {
        assertEquals(MailFolderType.SENT, MailFolderType.resolveByImapName("Sent", "/"));
        assertEquals(MailFolderType.SENT, MailFolderType.resolveByImapName("Sent Items", "/"));
        assertEquals(MailFolderType.SENT, MailFolderType.resolveByImapName("INBOX.Sent", "."));
        assertEquals(MailFolderType.SENT, MailFolderType.resolveByImapName("已发送", "/"));
        assertEquals(MailFolderType.TRASH, MailFolderType.resolveByImapName("Deleted Items", "/"));
        assertEquals(MailFolderType.JUNK, MailFolderType.resolveByImapName("INBOX/Spam", "/"));
        assertEquals(MailFolderType.INBOX, MailFolderType.resolveByImapName("inbox", "/"));
    }

    @Test
    @DisplayName("自定义/同名后缀不误判为系统文件夹")
    void shouldNotResolveCustomFolders() {
        assertNull(MailFolderType.resolveByImapName("Work.SentArchive", "."));
        assertNull(MailFolderType.resolveByImapName("Archive", "/"));
        assertNull(MailFolderType.resolveByImapName(null, "/"));
        assertNull(MailFolderType.resolveByImapName("  ", "/"));
    }

    @Test
    @DisplayName("层级末段识别大小写不敏感")
    void shouldResolveCaseInsensitive() {
        assertEquals(MailFolderType.DRAFT, MailFolderType.resolveByImapName("INBOX.dRaFtS", "."));
    }

    @Test
    @DisplayName("顶层判定按分隔符区分")
    void shouldDetectTopLevel() {
        assertTrue(MailFolderType.isTopLevel("Sent", "/"));
        assertFalse(MailFolderType.isTopLevel("INBOX/Sent", "/"));
        assertFalse(MailFolderType.isTopLevel("INBOX.Sent", "."));
        assertFalse(MailFolderType.isTopLevel(null, "/"));
        assertFalse(MailFolderType.isTopLevel("", "/"));
    }

    @Test
    @DisplayName("编码与默认值")
    void shouldExposeCodeAndDefaults() {
        assertEquals("INBOX", MailFolderType.INBOX.code());
        assertEquals("INBOX", MailFolderType.INBOX.defaultImapName());
        assertNull(MailFolderType.CUSTOM.defaultImapName());
        assertFalse(MailFolderType.CUSTOM.isSystem());
        assertTrue(MailFolderType.SENT.isSystem());
    }
}

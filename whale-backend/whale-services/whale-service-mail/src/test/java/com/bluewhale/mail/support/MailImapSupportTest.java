package com.bluewhale.mail.support;

import jakarta.mail.BodyPart;
import jakarta.mail.Header;
import jakarta.mail.Message;
import jakarta.mail.Multipart;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * 退信回执解析测试：MIME 分块形态与裸文本形态都要覆盖。
 *
 * @author BlueWhale
 */
class MailImapSupportTest {

    private MailImapSupport support;

    private Method parseBounce;

    @BeforeEach
    void setUp() throws Exception {
        // 解析逻辑不依赖凭据解析器，构造时传 null 即可
        support = new MailImapSupport(null);
        parseBounce = MailImapSupport.class.getDeclaredMethod("parseBounce", Message.class);
        parseBounce.setAccessible(true);
    }

    @Test
    @DisplayName("message/delivery-status 为 MIME 多段时解析收件人明细")
    void shouldParseMimeStatusBlocks() throws Exception {
        BodyPart perMessage = partWithHeaders(
                "Reporting-MTA", "dns; mx.example.com",
                "Original-Message-ID", "<orig@example.com>");
        BodyPart perRecipient = partWithHeaders(
                "Final-Recipient", "rfc822; user@example.com",
                "Action", "failed",
                "Status", "5.1.1",
                "Diagnostic-Code", "smtp; 550 5.1.1 user unknown",
                "Remote-MTA", "dns; mx.remote");
        Multipart blocks = mock(Multipart.class);
        when(blocks.getCount()).thenReturn(2);
        when(blocks.getBodyPart(0)).thenReturn(perMessage);
        when(blocks.getBodyPart(1)).thenReturn(perRecipient);

        BodyPart statusPart = mock(BodyPart.class);
        when(statusPart.getContentType()).thenReturn("message/delivery-status");
        when(statusPart.getContent()).thenReturn(blocks);

        BounceReport report = parse(reportMessage(statusPart)).orElseThrow();

        assertEquals("orig@example.com", report.originalMessageId());
        assertEquals("mx.example.com", report.reportingMta());
        assertEquals(1, report.recipients().size());
        BounceRecipient recipient = report.recipients().get(0);
        assertEquals("user@example.com", recipient.recipient());
        assertEquals("failed", recipient.action());
        assertEquals("5.1.1", recipient.statusCode());
        assertEquals("smtp; 550 5.1.1 user unknown", recipient.diagnostic());
        assertEquals("mx.remote", recipient.remoteMta());
    }

    @Test
    @DisplayName("delivery-status 为裸文本时按空行切块解析")
    void shouldParseRawTextStatusBlocks() throws Exception {
        String raw = """
                Reporting-MTA: dns; mx.example.com
                Original-Message-ID: <raw@example.com>

                Final-Recipient: rfc822; broken@example.com
                Action: failed
                Status: 5.1.1
                """;

        BounceReport report = parse(reportMessage(rawStatusPart(raw))).orElseThrow();

        assertEquals("raw@example.com", report.originalMessageId());
        assertEquals("broken@example.com", report.recipients().get(0).recipient());
    }

    @Test
    @DisplayName("折行续行需拼接后再取分号后的地址")
    void shouldJoinFoldedContinuationLines() throws Exception {
        String raw = """
                Reporting-MTA: dns; mx.example.com

                Final-Recipient: rfc822;
                 folded@example.com
                Action: failed
                """;

        BounceReport report = parse(reportMessage(rawStatusPart(raw))).orElseThrow();

        assertEquals("folded@example.com", report.recipients().get(0).recipient());
    }

    @Test
    @DisplayName("没有 Final-Recipient 时不当成退信")
    void shouldIgnoreReportWithoutRecipients() throws Exception {
        String raw = """
                Reporting-MTA: dns; mx.example.com
                Original-Message-ID: <only@example.com>
                """;

        assertFalse(parse(reportMessage(rawStatusPart(raw))).isPresent());
    }

    @Test
    @DisplayName("非 multipart/report 与内容不是 Multipart 时直接忽略")
    void shouldIgnoreNonReportMessages() throws Exception {
        Message plain = mock(Message.class);
        when(plain.getContentType()).thenReturn("text/plain");
        assertFalse(parse(plain).isPresent());

        Message broken = mock(Message.class);
        when(broken.getContentType()).thenReturn("multipart/report; report-type=delivery-status");
        when(broken.getContent()).thenReturn("not-a-multipart");
        assertFalse(parse(broken).isPresent());
    }

    @Test
    @DisplayName("缺少 Original-Message-ID 时原邮件ID为空")
    void shouldAllowMissingOriginalMessageId() throws Exception {
        String raw = """
                Reporting-MTA: dns; mx.example.com

                Final-Recipient: user@example.com
                Action: failed
                """;

        BounceReport report = parse(reportMessage(rawStatusPart(raw))).orElseThrow();

        assertNull(report.originalMessageId());
        assertEquals("user@example.com", report.recipients().get(0).recipient());
    }

    /**
     * 构造外层 multipart/report 邮件
     *
     * @param statusPart delivery-status 部件
     * @return 邮件 mock
     */
    private Message reportMessage(BodyPart statusPart) throws Exception {
        Multipart root = mock(Multipart.class);
        when(root.getCount()).thenReturn(1);
        when(root.getBodyPart(0)).thenReturn(statusPart);
        Message message = mock(Message.class);
        when(message.getContentType()).thenReturn("multipart/report; report-type=delivery-status");
        when(message.getContent()).thenReturn(root);
        return message;
    }

    /**
     * 构造裸文本 delivery-status 部件
     *
     * @param raw 裸文本
     * @return 部件 mock
     */
    private BodyPart rawStatusPart(String raw) throws Exception {
        BodyPart part = mock(BodyPart.class);
        when(part.getContentType()).thenReturn("message/delivery-status");
        when(part.getContent()).thenReturn(raw);
        when(part.getInputStream()).thenReturn(new ByteArrayInputStream(raw.getBytes(StandardCharsets.UTF_8)));
        return part;
    }

    /**
     * 构造带 header 的部件
     *
     * @param nameValues 键值对（name, value 交替）
     * @return 部件 mock
     */
    private BodyPart partWithHeaders(String... nameValues) throws Exception {
        List<Header> headers = new ArrayList<>();
        for (int i = 0; i + 1 < nameValues.length; i += 2) {
            headers.add(new Header(nameValues[i], nameValues[i + 1]));
        }
        BodyPart part = mock(BodyPart.class);
        when(part.getAllHeaders()).thenReturn(Collections.enumeration(headers));
        return part;
    }

    /**
     * 反射调用私有解析方法
     *
     * @param message 邮件
     * @return 解析结果
     */
    @SuppressWarnings("unchecked")
    private Optional<BounceReport> parse(Message message) throws Exception {
        return (Optional<BounceReport>) parseBounce.invoke(support, message);
    }
}

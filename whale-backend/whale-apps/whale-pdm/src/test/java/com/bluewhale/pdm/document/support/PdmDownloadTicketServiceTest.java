package com.bluewhale.pdm.document.support;

import com.bluewhale.common.core.exception.BizException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 下载票据单元测试：签发、绑定校验、防篡改。
 *
 * @author BlueWhale
 */
class PdmDownloadTicketServiceTest {

    private static final long USER_ID = 7L;

    private static final long DOCUMENT_ID = 100L;

    private static final long VERSION_ID = 200L;

    private final PdmDownloadTicketService service =
            new PdmDownloadTicketService("unit-test-secret", 120L);

    /**
     * 正常票据可校验通过，有效期符合配置。
     */
    @Test
    @DisplayName("签发票据并在绑定范围内校验通过")
    void shouldIssueAndVerifyTicket() {
        String ticket = service.issue(USER_ID, DOCUMENT_ID, VERSION_ID);

        assertTrue(ticket.contains("."));
        assertDoesNotThrow(() -> service.verify(ticket, USER_ID, DOCUMENT_ID, VERSION_ID));
        assertEquals(120L, service.expiresInSeconds());
    }

    /**
     * 用户 / 文档 / 版本任一不匹配即拒绝。
     */
    @Test
    @DisplayName("绑定关系不匹配时拒绝")
    void shouldRejectMismatchedBinding() {
        String ticket = service.issue(USER_ID, DOCUMENT_ID, VERSION_ID);

        assertThrows(BizException.class, () -> service.verify(ticket, 8L, DOCUMENT_ID, VERSION_ID));
        assertThrows(BizException.class, () -> service.verify(ticket, USER_ID, 101L, VERSION_ID));
        assertThrows(BizException.class, () -> service.verify(ticket, USER_ID, DOCUMENT_ID, 201L));
    }

    /**
     * 篡改签名或载荷即拒绝。
     */
    @Test
    @DisplayName("篡改票据时拒绝")
    void shouldRejectTamperedTicket() {
        String ticket = service.issue(USER_ID, DOCUMENT_ID, VERSION_ID);
        String tampered = ticket.substring(0, ticket.length() - 1)
                + (ticket.endsWith("A") ? "B" : "A");

        assertNotEquals(ticket, tampered);
        assertThrows(BizException.class, () -> service.verify(tampered, USER_ID, DOCUMENT_ID, VERSION_ID));
        assertThrows(BizException.class, () -> service.verify("", USER_ID, DOCUMENT_ID, VERSION_ID));
        assertThrows(BizException.class, () -> service.verify(null, USER_ID, DOCUMENT_ID, VERSION_ID));
    }
}

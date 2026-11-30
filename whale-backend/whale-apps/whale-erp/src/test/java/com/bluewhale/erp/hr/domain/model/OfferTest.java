package com.bluewhale.erp.hr.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link Offer} 单元测试。
 *
 * @author BlueWhale
 */
class OfferTest {

    @Test
    @DisplayName("创建：初始为草稿且字段完整")
    void shouldCreateDraftOffer() {
        Offer offer = offer();

        assertEquals(HrStatus.OFFER_DRAFT, offer.getStatus());
        assertEquals("ORG-01", offer.getOrgCode());
        assertEquals(new BigDecimal("15000.00"), offer.getMonthlySalary());
        assertEquals(3, offer.getProbationMonths());
    }

    @Test
    @DisplayName("创建：月薪非正、组织或岗位为空、入职日期为空拒绝")
    void shouldRejectInvalidOffer() {
        assertEquals(ErpErrorCode.HR_RECRUIT_INVALID, assertThrows(BizException.class,
                () -> Offer.create(1L, "ORG-01", "Java 工程师", BigDecimal.ZERO,
                        LocalDate.of(2026, 12, 1), 3, null)).getCode());
        assertEquals(ErpErrorCode.HR_RECRUIT_INVALID, assertThrows(BizException.class,
                () -> Offer.create(1L, " ", "Java 工程师", new BigDecimal("10000"),
                        LocalDate.of(2026, 12, 1), 3, null)).getCode());
        assertEquals(ErpErrorCode.HR_RECRUIT_INVALID, assertThrows(BizException.class,
                () -> Offer.create(1L, "ORG-01", "Java 工程师", new BigDecimal("10000"),
                        null, 3, null)).getCode());
        assertEquals(ErpErrorCode.HR_RECRUIT_INVALID, assertThrows(BizException.class,
                () -> Offer.create(1L, "ORG-01", "Java 工程师", new BigDecimal("10000"),
                        LocalDate.of(2026, 12, 1), -1, null)).getCode());
    }

    @Test
    @DisplayName("流程：草稿 → 已发送 → 已接受")
    void shouldSendAndAccept() {
        Offer offer = offer();

        offer.send();
        assertEquals(HrStatus.OFFER_SENT, offer.getStatus());

        offer.accept();
        assertEquals(HrStatus.OFFER_ACCEPTED, offer.getStatus());
    }

    @Test
    @DisplayName("流程：草稿未发送不可接受")
    void shouldRejectAcceptDraft() {
        Offer offer = offer();

        assertEquals(ErpErrorCode.OFFER_STATE_CONFLICT,
                assertThrows(BizException.class, offer::accept).getCode());
    }

    @Test
    @DisplayName("流程：已接受不可再次接受或发送")
    void shouldRejectRepeatOperation() {
        Offer offer = offer();
        offer.send();
        offer.accept();

        assertEquals(ErpErrorCode.OFFER_STATE_CONFLICT,
                assertThrows(BizException.class, offer::accept).getCode());
        assertEquals(ErpErrorCode.OFFER_STATE_CONFLICT,
                assertThrows(BizException.class, offer::send).getCode());
    }

    @Test
    @DisplayName("流程：草稿或已发送可拒绝，已接受不可拒绝")
    void shouldRejectOffer() {
        Offer draft = offer();
        draft.reject();
        assertEquals(HrStatus.OFFER_REJECTED, draft.getStatus());
        assertNull(draft.getRemark());

        Offer accepted = offer();
        accepted.send();
        accepted.accept();
        assertEquals(ErpErrorCode.OFFER_STATE_CONFLICT,
                assertThrows(BizException.class, accepted::reject).getCode());
    }

    /**
     * 构造草稿 Offer。
     *
     * @return Offer
     */
    private Offer offer() {
        return Offer.create(1L, "ORG-01", "Java 工程师", new BigDecimal("15000.00"),
                LocalDate.of(2026, 12, 1), 3, null);
    }
}

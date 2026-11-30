package com.bluewhale.erp.finance.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link Note} 单元测试。
 *
 * @author BlueWhale
 */
class NoteTest {

    @Test
    @DisplayName("新建票据：初始持有态且金额规范化为两位小数")
    void shouldCreateNote() {
        Note note = Note.create("N2026001", FinanceStatus.NOTE_TYPE_RECEIVABLE, "客户甲",
                "招商银行", new BigDecimal("1000.5"),
                LocalDate.of(2026, 11, 1), LocalDate.of(2027, 2, 1), "销售回款票据");

        assertEquals("N2026001", note.getNoteNo());
        assertEquals(FinanceStatus.NOTE_TYPE_RECEIVABLE, note.getNoteType());
        assertEquals("客户甲", note.getCounterpartyName());
        assertEquals("招商银行", note.getBankName());
        assertEquals(0, note.getFaceAmount().compareTo(new BigDecimal("1000.50")));
        assertEquals(FinanceStatus.NOTE_HOLDING, note.getStatus());
    }

    @Test
    @DisplayName("新建票据：类型、必填字段非法时拒绝")
    void shouldRejectInvalidNote() {
        assertEquals(ErpErrorCode.NOTE_INVALID, assertThrows(BizException.class,
                () -> Note.create("N2026001", "OTHER", "客户甲", "招商银行", BigDecimal.TEN,
                        LocalDate.of(2026, 11, 1), LocalDate.of(2027, 2, 1), null)).getCode());
        assertEquals(ErpErrorCode.NOTE_INVALID, assertThrows(BizException.class,
                () -> Note.create(" ", FinanceStatus.NOTE_TYPE_PAYABLE, "供应商甲", "工商银行", BigDecimal.TEN,
                        LocalDate.of(2026, 11, 1), LocalDate.of(2027, 2, 1), null)).getCode());
        assertEquals(ErpErrorCode.NOTE_INVALID, assertThrows(BizException.class,
                () -> Note.create("N2026001", FinanceStatus.NOTE_TYPE_PAYABLE, " ", "工商银行", BigDecimal.TEN,
                        LocalDate.of(2026, 11, 1), LocalDate.of(2027, 2, 1), null)).getCode());
        assertEquals(ErpErrorCode.NOTE_INVALID, assertThrows(BizException.class,
                () -> Note.create("N2026001", FinanceStatus.NOTE_TYPE_PAYABLE, "供应商甲", " ",
                        BigDecimal.TEN, LocalDate.of(2026, 11, 1), LocalDate.of(2027, 2, 1), null)).getCode());
        assertEquals(ErpErrorCode.NOTE_INVALID, assertThrows(BizException.class,
                () -> Note.create("N2026001", FinanceStatus.NOTE_TYPE_PAYABLE, "供应商甲", "工商银行",
                        BigDecimal.TEN, null, LocalDate.of(2027, 2, 1), null)).getCode());
    }

    @Test
    @DisplayName("新建票据：到期日早于出票日时拒绝")
    void shouldRejectDueDateBeforeIssueDate() {
        assertEquals(ErpErrorCode.NOTE_INVALID, assertThrows(BizException.class,
                () -> Note.create("N2026001", FinanceStatus.NOTE_TYPE_RECEIVABLE, "客户甲", "招商银行",
                        BigDecimal.TEN, LocalDate.of(2026, 11, 10), LocalDate.of(2026, 11, 9), null)).getCode());
    }

    @Test
    @DisplayName("新建票据：票面金额非正时按金额错误码拒绝")
    void shouldRejectNonPositiveAmount() {
        assertEquals(ErpErrorCode.AMOUNT_INVALID, assertThrows(BizException.class,
                () -> Note.create("N2026001", FinanceStatus.NOTE_TYPE_RECEIVABLE, "客户甲", "招商银行",
                        BigDecimal.ZERO, LocalDate.of(2026, 11, 1), LocalDate.of(2027, 2, 1), null)).getCode());
    }

    @Test
    @DisplayName("持有态票据可背书、贴现、兑付")
    void shouldTransitionFromHolding() {
        Note endorsed = note();
        endorsed.endorse();
        assertEquals(FinanceStatus.NOTE_ENDORSED, endorsed.getStatus());

        Note discounted = note();
        discounted.discount();
        assertEquals(FinanceStatus.NOTE_DISCOUNTED, discounted.getStatus());

        Note settled = note();
        settled.settle();
        assertEquals(FinanceStatus.NOTE_SETTLED, settled.getStatus());
    }

    @Test
    @DisplayName("已流转票据禁止再次流转")
    void shouldRejectTransitionWhenNotHolding() {
        Note note = note();
        note.settle();

        assertEquals(ErpErrorCode.NOTE_STATE_CONFLICT,
                assertThrows(BizException.class, note::endorse).getCode());
        assertEquals(ErpErrorCode.NOTE_STATE_CONFLICT,
                assertThrows(BizException.class, note::discount).getCode());
    }

    /**
     * 构造持有态票据。
     *
     * @return 票据
     */
    private Note note() {
        return Note.create("N2026001", FinanceStatus.NOTE_TYPE_PAYABLE, "供应商甲", "工商银行",
                new BigDecimal("500"), LocalDate.of(2026, 11, 1), LocalDate.of(2027, 2, 1), null);
    }
}

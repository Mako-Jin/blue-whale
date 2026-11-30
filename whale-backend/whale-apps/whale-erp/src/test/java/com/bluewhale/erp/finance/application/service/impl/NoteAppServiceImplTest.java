package com.bluewhale.erp.finance.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.finance.application.command.NoteCreateCommand;
import com.bluewhale.erp.finance.domain.model.FinanceStatus;
import com.bluewhale.erp.finance.domain.model.Note;
import com.bluewhale.erp.finance.domain.repository.NoteRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link NoteAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class NoteAppServiceImplTest {

    private final NoteRepository noteRepository = mock(NoteRepository.class);

    private final NoteAppServiceImpl service = new NoteAppServiceImpl(noteRepository);

    @Test
    @DisplayName("票据录入：票号未占用时写入")
    void shouldInsertNote() {
        when(noteRepository.findByNoteNo("N2026001")).thenReturn(Optional.empty());

        var view = service.createNote(command("N2026001"));

        assertEquals("N2026001", view.getNoteNo());
        assertEquals(FinanceStatus.NOTE_HOLDING, view.getStatus());
        verify(noteRepository).insert(any(Note.class));
    }

    @Test
    @DisplayName("票据录入：票号重复时拒绝")
    void shouldRejectDuplicateNoteNo() {
        when(noteRepository.findByNoteNo("N2026001")).thenReturn(Optional.of(note()));

        assertEquals(ErpErrorCode.NOTE_NO_CONFLICT, assertThrows(BizException.class,
                () -> service.createNote(command("N2026001"))).getCode());
        verify(noteRepository, never()).insert(any());
    }

    @Test
    @DisplayName("票据背书：存在则流转为已背书")
    void shouldEndorse() {
        Note note = note();
        when(noteRepository.findById(1L)).thenReturn(Optional.of(note));

        var view = service.endorse(1L);

        assertEquals(FinanceStatus.NOTE_ENDORSED, view.getStatus());
        verify(noteRepository).update(note);
    }

    @Test
    @DisplayName("票据贴现：存在则流转为已贴现")
    void shouldDiscount() {
        Note note = note();
        when(noteRepository.findById(1L)).thenReturn(Optional.of(note));

        assertEquals(FinanceStatus.NOTE_DISCOUNTED, service.discount(1L).getStatus());
        verify(noteRepository).update(note);
    }

    @Test
    @DisplayName("票据兑付：存在则流转为已兑付")
    void shouldSettle() {
        Note note = note();
        when(noteRepository.findById(1L)).thenReturn(Optional.of(note));

        assertEquals(FinanceStatus.NOTE_SETTLED, service.settle(1L).getStatus());
        verify(noteRepository).update(note);
    }

    @Test
    @DisplayName("票据流转：不存在时拒绝")
    void shouldRejectMissingNote() {
        when(noteRepository.findById(9L)).thenReturn(Optional.empty());

        assertEquals(ErpErrorCode.NOTE_NOT_FOUND, assertThrows(BizException.class,
                () -> service.endorse(9L)).getCode());
    }

    /**
     * 构造票据录入命令。
     *
     * @param noteNo 票号
     * @return 命令
     */
    private NoteCreateCommand command(String noteNo) {
        NoteCreateCommand command = new NoteCreateCommand();
        command.setNoteNo(noteNo);
        command.setNoteType(FinanceStatus.NOTE_TYPE_RECEIVABLE);
        command.setCounterpartyName("客户甲");
        command.setBankName("招商银行");
        command.setFaceAmount(new BigDecimal("1000"));
        command.setIssueDate(LocalDate.of(2026, 11, 1));
        command.setDueDate(LocalDate.of(2027, 2, 1));
        return command;
    }

    /**
     * 构造持有态票据。
     *
     * @return 票据
     */
    private Note note() {
        Note note = Note.create("N2026001", FinanceStatus.NOTE_TYPE_RECEIVABLE, "客户甲", "招商银行",
                new BigDecimal("1000"), LocalDate.of(2026, 11, 1), LocalDate.of(2027, 2, 1), null);
        note.setId(1L);
        return note;
    }
}

package com.bluewhale.erp.finance.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.finance.application.command.NoteCreateCommand;
import com.bluewhale.erp.finance.application.service.NoteAppService;
import com.bluewhale.erp.finance.application.view.NoteView;
import com.bluewhale.erp.finance.domain.model.Note;
import com.bluewhale.erp.finance.domain.model.NoteQuery;
import com.bluewhale.erp.finance.domain.repository.NoteRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.function.Consumer;

/**
 * 票据管理应用服务实现。
 *
 * <p>票据只做状态流转不做物理删除；录入时票号租户内唯一，流转时仅持有态可操作。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class NoteAppServiceImpl implements NoteAppService {

    private final NoteRepository noteRepository;

    @Override
    public PageResult<NoteView> pageNotes(NoteQuery query) {
        List<NoteView> records = noteRepository.page(query).stream()
                .map(NoteView::of)
                .toList();
        return PageResult.of(records, noteRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public NoteView createNote(NoteCreateCommand command) {
        Note note = Note.create(command.getNoteNo(), command.getNoteType(), command.getCounterpartyName(),
                command.getBankName(), command.getFaceAmount(), command.getIssueDate(),
                command.getDueDate(), command.getRemark());
        if (noteRepository.findByNoteNo(note.getNoteNo()).isPresent()) {
            throw ErpErrorCode.exception(ErpErrorCode.NOTE_NO_CONFLICT);
        }
        noteRepository.insert(note);
        return NoteView.of(note);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public NoteView endorse(Long id) {
        return transition(id, Note::endorse);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public NoteView discount(Long id) {
        return transition(id, Note::discount);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public NoteView settle(Long id) {
        return transition(id, Note::settle);
    }

    /**
     * 执行票据状态流转并持久化。
     *
     * @param id     票据主键
     * @param action 流转动作
     * @return 票据视图
     */
    private NoteView transition(Long id, Consumer<Note> action) {
        Note note = noteRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.NOTE_NOT_FOUND));
        action.accept(note);
        noteRepository.update(note);
        return NoteView.of(note);
    }
}

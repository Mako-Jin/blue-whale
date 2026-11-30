package com.bluewhale.erp.finance.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.finance.domain.model.Note;
import com.bluewhale.erp.finance.domain.model.NoteQuery;
import com.bluewhale.erp.finance.domain.repository.NoteRepository;
import com.bluewhale.erp.finance.infrastructure.persistence.entity.NoteEntity;
import com.bluewhale.erp.finance.infrastructure.persistence.mapper.NoteMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 票据仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class NoteRepositoryImpl implements NoteRepository {

    private final NoteMapper noteMapper;

    @Override
    public List<Note> page(NoteQuery query) {
        Page<NoteEntity> page = noteMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)),
                filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(NoteQuery query) {
        return noteMapper.selectCount(filter(query));
    }

    @Override
    public Optional<Note> findById(Long id) {
        return Optional.ofNullable(noteMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<Note> findByNoteNo(String noteNo) {
        return Optional.ofNullable(noteMapper.selectOne(new LambdaQueryWrapper<NoteEntity>()
                .eq(NoteEntity::getNoteNo, noteNo)
                .last("limit 1"))).map(this::toDomain);
    }

    @Override
    public void insert(Note note) {
        NoteEntity entity = new NoteEntity();
        fill(entity, note);
        noteMapper.insert(entity);
        note.setId(entity.getId());
    }

    @Override
    public void update(Note note) {
        NoteEntity entity = new NoteEntity();
        entity.setId(note.getId());
        fill(entity, note);
        noteMapper.updateById(entity);
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<NoteEntity> filter(NoteQuery query) {
        LambdaQueryWrapper<NoteEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(w -> w.like(NoteEntity::getNoteNo, query.getKeyword())
                    .or().like(NoteEntity::getCounterpartyName, query.getKeyword()));
        }
        if (StringUtils.hasText(query.getNoteType())) {
            wrapper.eq(NoteEntity::getNoteType, query.getNoteType());
        }
        if (StringUtils.hasText(query.getStatus())) {
            wrapper.eq(NoteEntity::getStatus, query.getStatus());
        }
        return wrapper.orderByAsc(NoteEntity::getDueDate)
                .orderByAsc(NoteEntity::getNoteNo);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private Note toDomain(NoteEntity entity) {
        Note note = new Note();
        note.setId(entity.getId());
        note.setNoteNo(entity.getNoteNo());
        note.setNoteType(entity.getNoteType());
        note.setCounterpartyName(entity.getCounterpartyName());
        note.setBankName(entity.getBankName());
        note.setFaceAmount(entity.getFaceAmount());
        note.setIssueDate(entity.getIssueDate());
        note.setDueDate(entity.getDueDate());
        note.setStatus(entity.getStatus());
        note.setRemark(entity.getRemark());
        return note;
    }

    /**
     * 领域模型写入实体。
     *
     * @param entity 实体
     * @param note   领域模型
     */
    private void fill(NoteEntity entity, Note note) {
        entity.setNoteNo(note.getNoteNo());
        entity.setNoteType(note.getNoteType());
        entity.setCounterpartyName(note.getCounterpartyName());
        entity.setBankName(note.getBankName());
        entity.setFaceAmount(note.getFaceAmount());
        entity.setIssueDate(note.getIssueDate());
        entity.setDueDate(note.getDueDate());
        entity.setStatus(note.getStatus());
        entity.setRemark(note.getRemark());
    }
}

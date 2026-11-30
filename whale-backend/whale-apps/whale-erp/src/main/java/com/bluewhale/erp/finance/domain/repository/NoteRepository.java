package com.bluewhale.erp.finance.domain.repository;

import com.bluewhale.erp.finance.domain.model.Note;
import com.bluewhale.erp.finance.domain.model.NoteQuery;

import java.util.List;
import java.util.Optional;

/**
 * 票据台账仓储。
 *
 * @author BlueWhale
 */
public interface NoteRepository {

    /**
     * 分页查询票据。
     *
     * @param query 查询条件
     * @return 票据列表
     */
    List<Note> page(NoteQuery query);

    /**
     * 统计票据数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(NoteQuery query);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 票据
     */
    Optional<Note> findById(Long id);

    /**
     * 按票据号码查询。
     *
     * @param noteNo 票据号码
     * @return 票据
     */
    Optional<Note> findByNoteNo(String noteNo);

    /**
     * 新增票据。
     *
     * @param note 票据
     */
    void insert(Note note);

    /**
     * 更新票据。
     *
     * @param note 票据
     */
    void update(Note note);
}

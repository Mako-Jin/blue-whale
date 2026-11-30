package com.bluewhale.erp.finance.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.finance.application.command.NoteCreateCommand;
import com.bluewhale.erp.finance.application.view.NoteView;
import com.bluewhale.erp.finance.domain.model.NoteQuery;

/**
 * 票据管理应用服务：应收/应付票据台账与状态流转。
 *
 * @author BlueWhale
 */
public interface NoteAppService {

    /**
     * 票据分页。
     *
     * @param query 查询条件
     * @return 票据分页
     */
    PageResult<NoteView> pageNotes(NoteQuery query);

    /**
     * 录入票据（票号冲突拒绝）。
     *
     * @param command 录入命令
     * @return 票据视图
     */
    NoteView createNote(NoteCreateCommand command);

    /**
     * 背书转让。
     *
     * @param id 票据主键
     * @return 票据视图
     */
    NoteView endorse(Long id);

    /**
     * 贴现。
     *
     * @param id 票据主键
     * @return 票据视图
     */
    NoteView discount(Long id);

    /**
     * 兑付。
     *
     * @param id 票据主键
     * @return 票据视图
     */
    NoteView settle(Long id);
}

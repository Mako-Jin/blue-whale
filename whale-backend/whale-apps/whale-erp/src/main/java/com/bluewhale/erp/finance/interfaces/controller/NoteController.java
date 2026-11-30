package com.bluewhale.erp.finance.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.erp.finance.application.command.NoteCreateCommand;
import com.bluewhale.erp.finance.application.service.NoteAppService;
import com.bluewhale.erp.finance.application.view.NoteView;
import com.bluewhale.erp.finance.domain.model.NoteQuery;
import com.bluewhale.erp.interfaces.support.PageParams;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 票据管理接口：应收/应付票据台账与背书、贴现、兑付。
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/erp/v{version}/finance/treasury/note", version = "1")
@RequiredArgsConstructor
public class NoteController {

    private final NoteAppService noteAppService;

    /**
     * 票据分页。
     *
     * @param query    查询条件
     * @param current  后端风格页码
     * @param pageNum  前端风格页码
     * @param size     后端风格条数
     * @param pageSize 前端风格条数
     * @return 票据分页
     */
    @GetMapping("/page")
    @RequirePermission("sys:erp:treasury:note:list")
    public Result<PageResult<NoteView>> notePage(
            @ModelAttribute NoteQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(noteAppService.pageNotes(query));
    }

    /**
     * 录入票据。
     *
     * @param command 录入命令
     * @return 票据视图
     */
    @PostMapping
    @RequirePermission("sys:erp:treasury:note:edit")
    @AuditLog(operation = "票据录入", type = OperateType.CREATE, targetType = "erp_fin_note")
    public Result<NoteView> createNote(@Valid @RequestBody NoteCreateCommand command) {
        return Result.ok(noteAppService.createNote(command));
    }

    /**
     * 背书转让。
     *
     * @param id 票据主键
     * @return 票据视图
     */
    @PostMapping("/{id}/endorse")
    @RequirePermission("sys:erp:treasury:note:edit")
    @AuditLog(operation = "票据背书", type = OperateType.UPDATE, targetType = "erp_fin_note")
    public Result<NoteView> endorse(@PathVariable("id") Long id) {
        return Result.ok(noteAppService.endorse(id));
    }

    /**
     * 贴现。
     *
     * @param id 票据主键
     * @return 票据视图
     */
    @PostMapping("/{id}/discount")
    @RequirePermission("sys:erp:treasury:note:edit")
    @AuditLog(operation = "票据贴现", type = OperateType.UPDATE, targetType = "erp_fin_note")
    public Result<NoteView> discount(@PathVariable("id") Long id) {
        return Result.ok(noteAppService.discount(id));
    }

    /**
     * 兑付。
     *
     * @param id 票据主键
     * @return 票据视图
     */
    @PostMapping("/{id}/settle")
    @RequirePermission("sys:erp:treasury:note:edit")
    @AuditLog(operation = "票据兑付", type = OperateType.UPDATE, targetType = "erp_fin_note")
    public Result<NoteView> settle(@PathVariable("id") Long id) {
        return Result.ok(noteAppService.settle(id));
    }
}

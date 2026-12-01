package com.bluewhale.erp.qc.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.erp.interfaces.support.PageParams;
import com.bluewhale.erp.qc.application.command.FmeaSaveCommand;
import com.bluewhale.erp.qc.application.service.FmeaAppService;
import com.bluewhale.erp.qc.application.view.FmeaView;
import com.bluewhale.erp.qc.domain.model.QcQuery;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * FMEA 失效模式与影响分析接口：条目分页、新增与编辑。
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/erp/v{version}/qc/fmea", version = "1")
@RequiredArgsConstructor
public class QcFmeaController {

    private final FmeaAppService fmeaAppService;

    /**
     * FMEA 条目分页，按 RPN 降序。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 条目分页
     */
    @GetMapping("/page")
    @RequirePermission("sys:erp:qc:inspection:list")
    public Result<PageResult<FmeaView>> pageFmea(
            @ModelAttribute QcQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(fmeaAppService.pageFmea(query));
    }

    /**
     * 新增 FMEA 条目。
     *
     * @param command 保存命令
     * @return 条目
     */
    @PostMapping
    @RequirePermission("sys:erp:qc:inspection:add")
    @AuditLog(operation = "新增 FMEA 条目", targetType = "erp_qc_fmea", type = OperateType.CREATE)
    public Result<FmeaView> createFmea(@Valid @RequestBody FmeaSaveCommand command) {
        return Result.ok(fmeaAppService.createFmea(command));
    }

    /**
     * 编辑 FMEA 条目。
     *
     * @param id 主键
     * @param command 保存命令
     * @return 条目
     */
    @PutMapping("/{id}")
    @RequirePermission("sys:erp:qc:inspection:add")
    @AuditLog(operation = "编辑 FMEA 条目", targetType = "erp_qc_fmea", type = OperateType.UPDATE)
    public Result<FmeaView> updateFmea(@PathVariable Long id,
                                       @Valid @RequestBody FmeaSaveCommand command) {
        return Result.ok(fmeaAppService.updateFmea(id, command));
    }
}

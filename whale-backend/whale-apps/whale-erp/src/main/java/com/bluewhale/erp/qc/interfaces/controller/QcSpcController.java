package com.bluewhale.erp.qc.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.erp.interfaces.support.PageParams;
import com.bluewhale.erp.qc.application.command.SpcSampleBatchCommand;
import com.bluewhale.erp.qc.application.service.SpcAppService;
import com.bluewhale.erp.qc.application.view.SpcCapabilityView;
import com.bluewhale.erp.qc.application.view.SpcSampleView;
import com.bluewhale.erp.qc.domain.model.QcQuery;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * SPC 过程能力接口：样本录入、样本分页与 Cp/Cpk 能力汇总。
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/erp/v{version}/qc/spc", version = "1")
@RequiredArgsConstructor
public class QcSpcController {

    private final SpcAppService spcAppService;

    /**
     * SPC 样本分页。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 样本分页
     */
    @GetMapping("/sample/page")
    @RequirePermission("sys:erp:qc:inspection:list")
    public Result<PageResult<SpcSampleView>> pageSamples(
            @ModelAttribute QcQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(spcAppService.pageSamples(query));
    }

    /**
     * 批量录入 SPC 样本。
     *
     * @param command 批量录入命令
     * @return 已入库样本
     */
    @PostMapping("/sample")
    @RequirePermission("sys:erp:qc:inspection:add")
    @AuditLog(operation = "录入 SPC 样本", targetType = "erp_qc_spc_sample", type = OperateType.CREATE)
    public Result<List<SpcSampleView>> recordSamples(@Valid @RequestBody SpcSampleBatchCommand command) {
        return Result.ok(spcAppService.recordSamples(command));
    }

    /**
     * 过程能力汇总（按物料 + 质量特性 + 设备/工序分组计算 Cp/Cpk）。
     *
     * @param query 查询条件（日期区间默认近 90 天）
     * @return 过程能力列表，Cpk 升序
     */
    @GetMapping("/capability")
    @RequirePermission("sys:erp:qc:inspection:list")
    public Result<List<SpcCapabilityView>> capability(@ModelAttribute QcQuery query) {
        return Result.ok(spcAppService.capability(query));
    }
}

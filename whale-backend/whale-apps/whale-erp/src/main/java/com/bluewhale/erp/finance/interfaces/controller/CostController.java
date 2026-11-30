package com.bluewhale.erp.finance.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.erp.finance.application.command.CostAllocationCommand;
import com.bluewhale.erp.finance.application.command.CostCollectionSaveCommand;
import com.bluewhale.erp.finance.application.service.CostAppService;
import com.bluewhale.erp.finance.application.view.CostAllocationView;
import com.bluewhale.erp.finance.application.view.CostCollectionView;
import com.bluewhale.erp.finance.domain.model.CostCollectionQuery;
import com.bluewhale.erp.interfaces.support.PageParams;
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
 * 成本核算接口：成本归集与按完工数量分摊。
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/erp/v{version}/finance/cost", version = "1")
@RequiredArgsConstructor
public class CostController {

    private final CostAppService costAppService;

    /**
     * 成本归集分页。
     *
     * @param query    查询条件
     * @param current  后端风格页码
     * @param pageNum  前端风格页码
     * @param size     后端风格条数
     * @param pageSize 前端风格条数
     * @return 归集分页
     */
    @GetMapping("/collection/page")
    @RequirePermission("sys:erp:cost:list")
    public Result<PageResult<CostCollectionView>> collectionPage(
            @ModelAttribute CostCollectionQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(costAppService.collectionPage(query));
    }

    /**
     * 录入成本归集（同期间同成本中心同类型覆盖金额）。
     *
     * @param command 录入命令
     * @return 归集视图
     */
    @PostMapping("/collection")
    @RequirePermission("sys:erp:cost:collect")
    @AuditLog(operation = "成本归集录入", type = OperateType.CREATE, targetType = "erp_fin_cost_collection")
    public Result<CostCollectionView> saveCollection(@Valid @RequestBody CostCollectionSaveCommand command) {
        return Result.ok(costAppService.saveCollection(command));
    }

    /**
     * 查询期间成本分摊结果。
     *
     * @param periodCode 期间 yyyyMM
     * @return 分摊结果
     */
    @GetMapping("/allocation")
    @RequirePermission("sys:erp:cost:list")
    public Result<List<CostAllocationView>> allocations(@RequestParam("periodCode") String periodCode) {
        return Result.ok(costAppService.allocations(periodCode));
    }

    /**
     * 运行成本分摊。
     *
     * @param command 分摊命令
     * @return 分摊结果
     */
    @PostMapping("/allocation/run")
    @RequirePermission("sys:erp:cost:allocate")
    @AuditLog(operation = "成本分摊运行", type = OperateType.UPDATE, targetType = "erp_fin_cost_allocation")
    public Result<List<CostAllocationView>> runAllocation(@Valid @RequestBody CostAllocationCommand command) {
        return Result.ok(costAppService.runAllocation(command));
    }
}

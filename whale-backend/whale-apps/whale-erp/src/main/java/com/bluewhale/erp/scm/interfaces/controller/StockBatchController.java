package com.bluewhale.erp.scm.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.erp.interfaces.support.PageParams;
import com.bluewhale.erp.scm.application.service.BatchAppService;
import com.bluewhale.erp.scm.application.view.BatchTraceView;
import com.bluewhale.erp.scm.application.view.StockBatchView;
import com.bluewhale.erp.scm.domain.model.ScmQuery;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 库存批次接口：批次分页与正反向追溯（只读）。
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/erp/v{version}/scm/stock/batch", version = "1")
@RequiredArgsConstructor
public class StockBatchController {

    private final BatchAppService batchAppService;

    /**
     * 批次登记分页。
     *
     * @param query    查询条件
     * @param current  后端风格页码
     * @param pageNum  前端风格页码
     * @param size     后端风格条数
     * @param pageSize 前端风格条数
     * @return 批次分页
     */
    @GetMapping("/page")
    @RequirePermission("sys:erp:stock:batch:list")
    public Result<PageResult<StockBatchView>> page(
            @ModelAttribute ScmQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(batchAppService.page(query));
    }

    /**
     * 批次追溯：入库来源与出库去向。
     *
     * @param id 批次主键
     * @return 追溯结果
     */
    @GetMapping("/{id}/trace")
    @RequirePermission("sys:erp:stock:batch:trace")
    public Result<BatchTraceView> trace(@PathVariable("id") Long id) {
        return Result.ok(batchAppService.trace(id));
    }
}

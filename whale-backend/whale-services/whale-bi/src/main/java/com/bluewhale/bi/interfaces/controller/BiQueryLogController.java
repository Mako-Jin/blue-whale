package com.bluewhale.bi.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.bi.application.service.BiQueryLogService;
import com.bluewhale.bi.application.view.QueryLogSummaryView;
import com.bluewhale.bi.application.view.QueryLogView;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * BI 查询审计接口。
 *
 * <p>只读接口：审计写入由取数链路自动完成，本接口不提供修改与删除能力。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/bi/v{version}/query-log", version = "1")
@RequiredArgsConstructor
public class BiQueryLogController {

    private final BiQueryLogService queryLogService;

    /**
     * 分页查询审计日志。
     *
     * @param current 页码
     * @param size 每页条数
     * @param channel 渠道过滤（ADMIN/EMBED/OPENAPI）
     * @param blocked 是否只看被拦截
     * @param datasetId 数据集过滤
     * @param keyword 关键字（分享编码/IP）
     * @return 分页结果
     */
    @GetMapping("/page")
    @RequirePermission("sys:bi:querylog:list")
    public Result<PageResult<QueryLogView>> page(@RequestParam(defaultValue = "1") int current,
                                                 @RequestParam(defaultValue = "20") int size,
                                                 @RequestParam(required = false) String channel,
                                                 @RequestParam(required = false) Boolean blocked,
                                                 @RequestParam(required = false) Long datasetId,
                                                 @RequestParam(required = false) String keyword) {
        return Result.ok(queryLogService.page(current, size, channel, blocked, datasetId, keyword));
    }

    /**
     * 慢查询榜。
     *
     * @param limit 返回条数
     * @return 审计日志
     */
    @GetMapping("/slow")
    @RequirePermission("sys:bi:querylog:list")
    public Result<List<QueryLogView>> slow(@RequestParam(defaultValue = "20") int limit) {
        return Result.ok(queryLogService.slowest(limit));
    }

    /**
     * 按渠道汇总。
     *
     * @param hours 统计窗口（小时）
     * @return 汇总视图
     */
    @GetMapping("/summary")
    @RequirePermission("sys:bi:querylog:list")
    public Result<QueryLogSummaryView> summary(@RequestParam(defaultValue = "24") int hours) {
        return Result.ok(queryLogService.summary(hours));
    }
}

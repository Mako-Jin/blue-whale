package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.service.BiQueryLogService;
import com.bluewhale.bi.application.view.QueryLogSummaryView;
import com.bluewhale.bi.application.view.QueryLogView;
import com.bluewhale.bi.domain.model.BiQueryLog;
import com.bluewhale.bi.domain.model.BiQueryLogStat;
import com.bluewhale.bi.domain.repository.BiQueryLogRepository;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * 查询审计查询实现。
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class BiQueryLogServiceImpl implements BiQueryLogService {

    /** 单页最多返回条数 */
    private static final int MAX_PAGE_SIZE = 200;

    /** 汇总默认窗口（小时） */
    private static final int DEFAULT_SUMMARY_HOURS = 24;

    /** 汇总最大窗口（小时，约 30 天） */
    private static final int MAX_SUMMARY_HOURS = 720;

    private final BiQueryLogRepository queryLogRepository;

    @Override
    public PageResult<QueryLogView> page(int current, int size, String channel, Boolean blocked,
                                         Long datasetId, String keyword) {
        TenantContext.requireId();
        int pageNo = Math.max(current, 1);
        int pageSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        List<QueryLogView> records = queryLogRepository.page(channel, blocked, datasetId, keyword, pageNo, pageSize)
                .stream().map(this::toView).toList();
        return PageResult.of(records, queryLogRepository.count(channel, blocked, datasetId, keyword),
                pageNo, pageSize);
    }

    @Override
    public List<QueryLogView> slowest(int limit) {
        TenantContext.requireId();
        return queryLogRepository.slowest(limit).stream().map(this::toView).toList();
    }

    @Override
    public QueryLogSummaryView summary(int hours) {
        TenantContext.requireId();
        int window = hours <= 0 ? DEFAULT_SUMMARY_HOURS : Math.min(hours, MAX_SUMMARY_HOURS);
        List<BiQueryLogStat> stats = queryLogRepository.summary(window);
        QueryLogSummaryView view = new QueryLogSummaryView();
        view.setHours(window);
        long total = 0L;
        long blocked = 0L;
        long costSum = 0L;
        long costWeight = 0L;
        for (BiQueryLogStat stat : stats) {
            QueryLogSummaryView.ChannelStat channelStat = new QueryLogSummaryView.ChannelStat();
            channelStat.setChannel(stat.getChannel());
            channelStat.setTotal(stat.getTotal());
            channelStat.setBlocked(stat.getBlocked());
            channelStat.setAvgCostMs(stat.getAvgCostMs());
            view.getChannels().add(channelStat);
            total += stat.getTotal();
            blocked += stat.getBlocked();
            costSum += stat.getAvgCostMs() * stat.getTotal();
            costWeight += stat.getTotal();
        }
        view.setTotal(total);
        view.setBlocked(blocked);
        view.setAvgCostMs(costWeight == 0 ? 0L : costSum / costWeight);
        return view;
    }

    /**
     * 领域对象转视图。
     *
     * @param log 审计日志
     * @return 审计视图
     */
    private QueryLogView toView(BiQueryLog log) {
        QueryLogView view = new QueryLogView();
        view.setId(log.getId());
        view.setUserId(log.getUserId());
        view.setDashboardId(log.getDashboardId());
        view.setChartId(log.getChartId());
        view.setDatasetId(log.getDatasetId());
        view.setShareCode(log.getShareCode());
        view.setChannel(log.getChannel() == null ? null : log.getChannel().name());
        view.setCostMs(log.getCostMs());
        view.setRowCount(log.getRowCount());
        view.setParamsDigest(log.getParamsDigest());
        view.setScopeDigest(log.getScopeDigest());
        view.setClientIp(log.getClientIp());
        view.setUserAgent(log.getUserAgent());
        view.setAnonymous(log.isAnonymous());
        view.setBlockedReason(log.getBlockedReason());
        view.setSqlDigest(log.getSqlDigest());
        view.setCreateTime(log.getCreateTime());
        return view;
    }
}

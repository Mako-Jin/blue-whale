package com.bluewhale.bi.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.bi.domain.model.BiQueryLog;
import com.bluewhale.bi.domain.model.BiQueryLogStat;
import com.bluewhale.bi.domain.model.QueryChannel;
import com.bluewhale.bi.domain.repository.BiQueryLogRepository;
import com.bluewhale.bi.infrastructure.persistence.mapper.BiQueryLogMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiQueryLogPo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * 查询审计仓储实现。
 *
 * <p>租户条件由 MyBatis-Plus 租户插件统一追加，本类不做任何跨租户查询。</p>
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class BiQueryLogRepositoryImpl implements BiQueryLogRepository {

    /** 默认慢查询榜条数上限 */
    private static final int MAX_SLOW_LIMIT = 100;

    private final BiQueryLogMapper queryLogMapper;

    @Override
    public void insert(BiQueryLog log) {
        BiQueryLogPo po = new BiQueryLogPo();
        po.setTenantId(log.getTenantId());
        po.setUserId(log.getUserId());
        po.setDashboardId(log.getDashboardId());
        po.setChartId(log.getChartId());
        po.setDatasetId(log.getDatasetId());
        po.setShareCode(log.getShareCode());
        po.setChannel(log.getChannel() == null ? QueryChannel.ADMIN.name() : log.getChannel().name());
        po.setCostMs(log.getCostMs());
        po.setRowCount(log.getRowCount());
        po.setParamsDigest(log.getParamsDigest());
        po.setScopeDigest(log.getScopeDigest());
        po.setClientIp(log.getClientIp());
        po.setUserAgent(log.getUserAgent());
        po.setAnonymous(log.isAnonymous() ? 1 : 0);
        po.setBlockedReason(log.getBlockedReason());
        po.setSqlDigest(log.getSqlDigest());
        queryLogMapper.insert(po);
    }

    @Override
    public List<BiQueryLog> page(String channel, Boolean blocked, Long datasetId, String keyword,
                                 int current, int size) {
        Page<BiQueryLogPo> page = queryLogMapper.selectPage(new Page<>(current, size),
                wrapper(channel, blocked, datasetId, keyword));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(String channel, Boolean blocked, Long datasetId, String keyword) {
        Long total = queryLogMapper.selectCount(wrapper(channel, blocked, datasetId, keyword));
        return total == null ? 0L : total;
    }

    @Override
    public List<BiQueryLog> slowest(int limit) {
        int rows = Math.min(Math.max(limit, 1), MAX_SLOW_LIMIT);
        LambdaQueryWrapper<BiQueryLogPo> wrapper = new LambdaQueryWrapper<BiQueryLogPo>()
                .isNull(BiQueryLogPo::getBlockedReason)
                .isNotNull(BiQueryLogPo::getCostMs)
                .orderByDesc(BiQueryLogPo::getCostMs)
                .last("LIMIT " + rows);
        return queryLogMapper.selectList(wrapper).stream().map(this::toDomain).toList();
    }

    @Override
    public List<BiQueryLogStat> summary(int sinceHours) {
        QueryWrapper<BiQueryLogPo> wrapper = new QueryWrapper<>();
        wrapper.select("channel", "COUNT(*) AS total",
                "SUM(CASE WHEN blocked_reason IS NOT NULL THEN 1 ELSE 0 END) AS blocked_total",
                "AVG(cost_ms) AS avg_cost");
        if (sinceHours > 0) {
            wrapper.ge("create_time", LocalDateTime.now().minusHours(sinceHours));
        }
        wrapper.groupBy("channel");
        List<Map<String, Object>> rows = queryLogMapper.selectMaps(wrapper);
        List<BiQueryLogStat> stats = new ArrayList<>(rows.size());
        for (Map<String, Object> row : rows) {
            BiQueryLogStat stat = new BiQueryLogStat();
            stat.setChannel(stringValue(row.get("channel")));
            stat.setTotal(longValue(row.get("total")));
            stat.setBlocked(longValue(row.get("blocked_total")));
            stat.setAvgCostMs(longValue(row.get("avg_cost")));
            stats.add(stat);
        }
        return stats;
    }

    /**
     * 构造列表查询条件。
     *
     * @param channel 渠道过滤
     * @param blocked 是否只看被拦截
     * @param datasetId 数据集过滤
     * @param keyword 关键字（分享编码/IP）
     * @return 查询条件
     */
    private LambdaQueryWrapper<BiQueryLogPo> wrapper(String channel, Boolean blocked, Long datasetId,
                                                     String keyword) {
        LambdaQueryWrapper<BiQueryLogPo> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(channel)) {
            wrapper.eq(BiQueryLogPo::getChannel, channel.trim().toUpperCase(java.util.Locale.ROOT));
        }
        if (blocked != null) {
            if (blocked) {
                wrapper.isNotNull(BiQueryLogPo::getBlockedReason);
            } else {
                wrapper.isNull(BiQueryLogPo::getBlockedReason);
            }
        }
        if (datasetId != null) {
            wrapper.eq(BiQueryLogPo::getDatasetId, datasetId);
        }
        if (StringUtils.hasText(keyword)) {
            String like = keyword.trim();
            wrapper.and(inner -> inner.like(BiQueryLogPo::getShareCode, like)
                    .or().like(BiQueryLogPo::getClientIp, like));
        }
        wrapper.orderByDesc(BiQueryLogPo::getCreateTime).orderByDesc(BiQueryLogPo::getId);
        return wrapper;
    }

    /**
     * 实体转领域对象。
     *
     * @param po 实体
     * @return 审计日志
     */
    private BiQueryLog toDomain(BiQueryLogPo po) {
        BiQueryLog log = new BiQueryLog();
        log.setId(po.getId());
        log.setTenantId(po.getTenantId());
        log.setUserId(po.getUserId());
        log.setDashboardId(po.getDashboardId());
        log.setChartId(po.getChartId());
        log.setDatasetId(po.getDatasetId());
        log.setShareCode(po.getShareCode());
        log.setChannel(channelOf(po.getChannel()));
        log.setCostMs(po.getCostMs());
        log.setRowCount(po.getRowCount());
        log.setParamsDigest(po.getParamsDigest());
        log.setScopeDigest(po.getScopeDigest());
        log.setClientIp(po.getClientIp());
        log.setUserAgent(po.getUserAgent());
        log.setAnonymous(po.getAnonymous() != null && po.getAnonymous() == 1);
        log.setBlockedReason(po.getBlockedReason());
        log.setSqlDigest(po.getSqlDigest());
        log.setCreateTime(po.getCreateTime());
        return log;
    }

    /**
     * 解析渠道（未知值回落 ADMIN，避免历史数据导致列表失败）。
     *
     * @param value 渠道文本
     * @return 渠道
     */
    private QueryChannel channelOf(String value) {
        if (!StringUtils.hasText(value)) {
            return QueryChannel.ADMIN;
        }
        try {
            return QueryChannel.valueOf(value);
        } catch (IllegalArgumentException exception) {
            return QueryChannel.ADMIN;
        }
    }

    /**
     * 读取字符串列。
     *
     * @param value 原始值
     * @return 字符串
     */
    private String stringValue(Object value) {
        return value == null ? null : String.valueOf(value);
    }

    /**
     * 读取数字列。
     *
     * @param value 原始值
     * @return 数字（空值返回 0）
     */
    private long longValue(Object value) {
        return value instanceof Number number ? number.longValue() : 0L;
    }
}

package com.bluewhale.map.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.map.config.MapProperties;
import com.bluewhale.map.po.MapQuotaMonthlyPo;
import com.bluewhale.map.po.MapQuotaUsagePo;
import com.bluewhale.map.mapper.MapQuotaMonthlyMapper;
import com.bluewhale.map.mapper.MapQuotaUsageMapper;
import com.bluewhale.map.service.MapProviderSettingsService;
import com.bluewhale.map.service.MapQuotaService;
import com.bluewhale.map.vo.ProviderHealthVO;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

/**
 * 配额服务实现。
 *
 * <p><b>准入按月度、统计按日。</b>供应商的免费额度（如高德 150000 次/月）是按月计的，
 * 按日卡一个「一万次」既挡不住月初第一天打穿，也会在跨月时释放不出新额度。
 * 因此判定统一落在 {@code map_quota_monthly}，日表只作为近七日趋势的流水。</p>
 *
 * <p><b>兜底口径</b>：数据库异常时放行。理由是这个方法在每次外呼前被调用，
 * 如果计数表不可用就拒绝服务，等于把「统计功能」升级成「单点故障」；
 * 而放行的后果只是可能多打几次接口，供应商自己也会兜一层限流。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class MapQuotaServiceImpl implements MapQuotaService {

    /** 不限额度标识 */
    private static final int UNLIMITED = 0;

    /** 剩余量「不限」的返回值 */
    private static final int REMAINING_UNLIMITED = -1;

    /** 月度配额 Mapper */
    private final MapQuotaMonthlyMapper monthlyMapper;

    /** 日配额用量 Mapper */
    private final MapQuotaUsageMapper quotaMapper;

    /** 供应商配置服务（月度上限来源） */
    private final MapProviderSettingsService settings;

    /** 服务配置 */
    private final MapProperties properties;

    /**
     * {@inheritDoc}
     */
    @Override
    public boolean tryAcquire(String provider) {
        int limit = monthlyLimitOf(provider);
        String month = YearMonth.now().toString();
        try {
            ensureMonthlyRow(provider, month, limit);
            boolean allowed = monthlyMapper.tryConsume(provider, month, limit) > 0;
            if (allowed) {
                recordDaily(provider);
            }
            return allowed;
        } catch (RuntimeException ex) {
            log.warn("配额计数失败，本次放行：provider={}，原因={}", provider, ex.getMessage());
            return true;
        }
    }

    /**
     * {@inheritDoc}
     */
    @Override
    public ProviderHealthVO quotaOf(String provider) {
        ProviderHealthVO view = new ProviderHealthVO();
        view.setName(provider);

        MapQuotaUsagePo usage = findDailyRow(provider);
        int used = usage == null || usage.getUsedCount() == null ? 0 : usage.getUsedCount();
        int limit = usage == null || usage.getLimitCount() == null ? UNLIMITED : usage.getLimitCount();
        view.setUsedToday(used);
        view.setLimitToday(limit);
        view.setRemaining(limit == UNLIMITED ? REMAINING_UNLIMITED : Math.max(limit - used, 0));

        MapQuotaMonthlyPo monthly = findMonthlyRow(provider);
        int monthUsed = monthly == null || monthly.getUsedCount() == null ? 0 : monthly.getUsedCount();
        int monthLimit = monthlyLimitOf(provider);
        view.setUsedThisMonth(monthUsed);
        view.setMonthlyLimit(monthLimit);
        view.setMonthlyRemaining(monthLimit == UNLIMITED
                ? REMAINING_UNLIMITED : Math.max(monthLimit - monthUsed, 0));
        return view;
    }

    /**
     * {@inheritDoc}
     */
    @Override
    public MonthlyQuota monthlyQuota() {
        String month = YearMonth.now().toString();
        List<MapQuotaMonthlyPo> rows = monthlyMapper.selectList(new LambdaQueryWrapper<MapQuotaMonthlyPo>()
                .eq(MapQuotaMonthlyPo::getUsageMonth, month));
        long used = 0L;
        for (MapQuotaMonthlyPo row : rows) {
            used += row == null || row.getUsedCount() == null ? 0L : row.getUsedCount();
        }
        long limit = 0L;
        int providers = 0;
        for (String provider : properties.getProviders().keySet()) {
            MapProperties.ProviderConfig config = settings.effective(provider);
            if (config == null || !StringUtils.hasText(config.getKey())) {
                continue;
            }
            /* 0 是"不限"，加进上限合计会把其他供应商的真实上限一起稀释掉 */
            limit += Math.max(0, config.getMonthlyQuota());
            providers++;
        }
        return new MonthlyQuota(used, limit, providers);
    }

    /**
     * 查询今日用量行（租户维度）
     *
     * @param provider 供应商名
     * @return 用量行；不存在返回 {@code null}
     */
    private MapQuotaUsagePo findDailyRow(String provider) {
        LambdaQueryWrapper<MapQuotaUsagePo> wrapper = new LambdaQueryWrapper<MapQuotaUsagePo>()
                .eq(MapQuotaUsagePo::getProvider, provider)
                .eq(MapQuotaUsagePo::getUsageDate, LocalDate.now())
                .last("LIMIT 1");
        return quotaMapper.selectOne(wrapper);
    }

    /**
     * 查询本月用量行（平台维度）
     *
     * @param provider 供应商名
     * @return 用量行；不存在返回 {@code null}
     */
    private MapQuotaMonthlyPo findMonthlyRow(String provider) {
        return monthlyMapper.selectOne(new LambdaQueryWrapper<MapQuotaMonthlyPo>()
                .eq(MapQuotaMonthlyPo::getProvider, provider)
                .eq(MapQuotaMonthlyPo::getUsageMonth, YearMonth.now().toString())
                .last("LIMIT 1"));
    }

    /**
     * 确保本月用量行存在
     *
     * @param provider 供应商名
     * @param month    统计月份
     * @param limit    本月上限
     */
    private void ensureMonthlyRow(String provider, String month, int limit) {
        if (findMonthlyRow(provider) != null) {
            return;
        }
        MapQuotaMonthlyPo row = new MapQuotaMonthlyPo();
        row.setProvider(provider);
        row.setUsageMonth(month);
        row.setUsedCount(0);
        row.setLimitCount(limit);
        try {
            monthlyMapper.insert(row);
        } catch (DuplicateKeyException ex) {
            // 并发下另一个请求已经插入：唯一键就是这里的互斥手段，冲突即代表成功
            log.debug("月度配额行已由并发请求创建：provider={}，month={}", provider, month);
        }
    }

    /**
     * 记录一次当日调用量（只用于趋势统计，失败不影响准入）
     *
     * @param provider 供应商名
     */
    private void recordDaily(String provider) {
        try {
            Long tenantId = TenantContext.requireId();
            LocalDate today = LocalDate.now();
            ensureDailyRow(tenantId, provider, today);
            quotaMapper.incrementDaily(tenantId, provider, today);
        } catch (RuntimeException ex) {
            log.debug("日用量记录失败（不影响配额判定）：provider={}，原因={}", provider, ex.getMessage());
        }
    }

    /**
     * 确保今日用量行存在
     *
     * @param tenantId 租户ID
     * @param provider 供应商名
     * @param today    统计日期
     */
    private void ensureDailyRow(Long tenantId, String provider, LocalDate today) {
        if (findDailyRow(provider) != null) {
            return;
        }
        MapQuotaUsagePo row = new MapQuotaUsagePo();
        row.setProvider(provider);
        row.setUsageDate(today);
        row.setUsedCount(0);
        row.setLimitCount(UNLIMITED);
        try {
            quotaMapper.insert(row);
        } catch (DuplicateKeyException ex) {
            log.debug("日配额行已由并发请求创建：tenant={}，provider={}，date={}", tenantId, provider, today);
        }
    }

    /**
     * 读取供应商生效配置的月度上限
     *
     * @param provider 供应商名
     * @return 月度上限（0 表示不限）
     */
    private int monthlyLimitOf(String provider) {
        MapProperties.ProviderConfig config = settings.effective(provider);
        return config == null ? UNLIMITED : config.getMonthlyQuota();
    }
}

package com.bluewhale.map.service.impl;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.map.config.MapProperties;
import com.bluewhale.map.po.MapQuotaMonthlyPo;
import com.bluewhale.map.po.MapQuotaUsagePo;
import com.bluewhale.map.mapper.MapQuotaMonthlyMapper;
import com.bluewhale.map.mapper.MapQuotaUsageMapper;
import com.bluewhale.map.service.MapProviderSettingsService;
import com.bluewhale.map.service.MapQuotaService.MonthlyQuota;
import com.bluewhale.map.vo.ProviderHealthVO;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.dao.DuplicateKeyException;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Arrays;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 配额服务测试：月度表准入、日表只记趋势、数据库异常放行、配置上限汇总。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class MapQuotaServiceImplTest {

    @Mock
    private MapQuotaMonthlyMapper monthlyMapper;

    @Mock
    private MapQuotaUsageMapper quotaMapper;

    @Mock
    private MapProviderSettingsService settings;

    private MapProperties properties;

    private MapQuotaServiceImpl service;

    @BeforeAll
    static void initTableInfo() {
        MapperBuilderAssistant assistant = new MapperBuilderAssistant(new MybatisConfiguration(), "");
        TableInfoHelper.initTableInfo(assistant, MapQuotaMonthlyPo.class);
        TableInfoHelper.initTableInfo(assistant, MapQuotaUsagePo.class);
    }

    @BeforeEach
    void setUp() {
        properties = new MapProperties();
        properties.getProviders().put("amap", config("key-amap", 100));
        properties.getProviders().put("tencent", config("", 50));
        properties.getProviders().put("unlimited", config("key-unlimited", 0));
        Map<String, MapProperties.ProviderConfig> resolved = Map.of(
                "amap", config("key-amap", 100),
                "tencent", config("", 50),
                "unlimited", config("key-unlimited", 0));
        when(settings.effective(anyString())).thenAnswer(inv -> resolved.get(inv.getArgument(0)));
        service = new MapQuotaServiceImpl(monthlyMapper, quotaMapper, settings, properties);
        when(monthlyMapper.selectOne(any())).thenReturn(null);
        when(quotaMapper.selectOne(any())).thenReturn(null);
        TenantContext.set(7L);
    }

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    @Test
    void tryAcquireInitializesMonthlyRowAndRecordsDailyUsage() {
        when(monthlyMapper.tryConsume(anyString(), anyString(), eq(100))).thenReturn(1);

        assertTrue(service.tryAcquire("amap"));

        verify(monthlyMapper).insert(any(MapQuotaMonthlyPo.class));
        verify(quotaMapper).insert(any(MapQuotaUsagePo.class));
        verify(quotaMapper).incrementDaily(eq(7L), eq("amap"), any(LocalDate.class));
    }

    @Test
    void exhaustedMonthlyQuotaRejectsWithoutDailyRecord() {
        MapQuotaMonthlyPo row = monthlyRow("amap", 100, 100);
        when(monthlyMapper.selectOne(any())).thenReturn(row);
        when(monthlyMapper.tryConsume(anyString(), anyString(), eq(100))).thenReturn(0);

        assertFalse(service.tryAcquire("amap"));

        verify(monthlyMapper, never()).insert(any(MapQuotaMonthlyPo.class));
        verify(quotaMapper, never()).incrementDaily(any(), anyString(), any());
    }

    @Test
    void databaseFailureFailsOpen() {
        when(monthlyMapper.selectOne(any())).thenThrow(new IllegalStateException("db down"));

        assertTrue(service.tryAcquire("amap"));

        verify(monthlyMapper, never()).tryConsume(anyString(), anyString(), anyInt());
    }

    @Test
    void concurrentInsertIsTreatedAsSuccess() {
        when(monthlyMapper.insert(any(MapQuotaMonthlyPo.class))).thenThrow(new DuplicateKeyException("duplicate"));
        when(quotaMapper.insert(any(MapQuotaUsagePo.class))).thenThrow(new DuplicateKeyException("duplicate"));
        when(monthlyMapper.tryConsume(anyString(), anyString(), eq(100))).thenReturn(1);

        assertTrue(service.tryAcquire("amap"));

        verify(quotaMapper).incrementDaily(eq(7L), eq("amap"), any(LocalDate.class));
    }

    @Test
    void quotaViewUsesDailyForTodayAndMonthlyForThisMonth() {
        MapQuotaUsagePo daily = new MapQuotaUsagePo();
        daily.setUsedCount(3);
        daily.setLimitCount(10);
        when(quotaMapper.selectOne(any())).thenReturn(daily);
        when(monthlyMapper.selectOne(any())).thenReturn(monthlyRow("amap", 100, 7));

        ProviderHealthVO view = service.quotaOf("amap");

        assertEquals(3, view.getUsedToday());
        assertEquals(10, view.getLimitToday());
        assertEquals(7, view.getRemaining());
        assertEquals(7, view.getUsedThisMonth());
        assertEquals(100, view.getMonthlyLimit());
        assertEquals(93, view.getMonthlyRemaining());
    }

    @Test
    void unlimitedMonthlyLimitReturnsMinusOne() {
        when(monthlyMapper.selectOne(any())).thenReturn(monthlyRow("unlimited", 0, 4));

        ProviderHealthVO view = service.quotaOf("unlimited");

        assertEquals(-1, view.getRemaining());
        assertEquals(-1, view.getMonthlyRemaining());
        assertEquals(4, view.getUsedThisMonth());
    }

    @Test
    void monthlyQuotaSumsConfiguredProvidersAndIgnoresUnlimited() {
        MapQuotaMonthlyPo used = monthlyRow("amap", 100, 5);
        MapQuotaMonthlyPo nullCount = new MapQuotaMonthlyPo();
        nullCount.setUsageMonth(YearMonth.now().toString());
        when(monthlyMapper.selectList(any())).thenReturn(Arrays.asList(used, nullCount, null));

        MonthlyQuota quota = service.monthlyQuota();

        assertEquals(5L, quota.used());
        assertEquals(100L, quota.limit());
        assertEquals(2, quota.providers());
    }

    private static MapProperties.ProviderConfig config(String key, int quota) {
        MapProperties.ProviderConfig config = new MapProperties.ProviderConfig();
        config.setKey(key);
        config.setMonthlyQuota(quota);
        return config;
    }

    private static MapQuotaMonthlyPo monthlyRow(String provider, int limit, int used) {
        MapQuotaMonthlyPo row = new MapQuotaMonthlyPo();
        row.setProvider(provider);
        row.setUsageMonth(YearMonth.now().toString());
        row.setLimitCount(limit);
        row.setUsedCount(used);
        return row;
    }
}

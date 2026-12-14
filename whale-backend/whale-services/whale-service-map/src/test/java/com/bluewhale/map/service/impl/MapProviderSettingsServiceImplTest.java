package com.bluewhale.map.service.impl;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.map.config.MapProperties;
import com.bluewhale.map.config.MapSecretCipher;
import com.bluewhale.map.dto.MapProviderSettingSaveRequest;
import com.bluewhale.map.po.MapProviderSettingPo;
import com.bluewhale.map.po.MapQuotaMonthlyPo;
import com.bluewhale.map.mapper.MapProviderSettingMapper;
import com.bluewhale.map.mapper.MapQuotaMonthlyMapper;
import com.bluewhale.map.vo.MapProviderSettingVO;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 供应商接入配置测试：环境变量兜底、数据库密文优先、停用不再回落、保存版本递增。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class MapProviderSettingsServiceImplTest {

    @Mock
    private MapProviderSettingMapper settingMapper;

    @Mock
    private MapQuotaMonthlyMapper monthlyMapper;

    private MapSecretCipher cipher;

    private MapProperties properties;

    private MapProviderSettingsServiceImpl service;

    @BeforeAll
    static void initTableInfo() {
        MapperBuilderAssistant assistant = new MapperBuilderAssistant(new MybatisConfiguration(), "");
        TableInfoHelper.initTableInfo(assistant, MapProviderSettingPo.class);
        TableInfoHelper.initTableInfo(assistant, MapQuotaMonthlyPo.class);
    }

    @BeforeEach
    void setUp() {
        cipher = new MapSecretCipher(Base64.getEncoder()
                .encodeToString("0123456789abcdef".getBytes(StandardCharsets.UTF_8)));
        properties = new MapProperties();
        properties.getProviders().put("tencent", provider("env-key", "https://env.tencent", 100));
        properties.getProviders().put("amap", provider("", "https://env.amap", 0));
        service = new MapProviderSettingsServiceImpl(settingMapper, monthlyMapper, cipher, properties);
        when(settingMapper.selectList(isNull())).thenReturn(List.of());
        when(monthlyMapper.selectOne(any())).thenReturn(null);
    }

    @Test
    void environmentIsUsedWhenNoDatabaseRow() {
        service.init();

        assertEquals("env-key", service.effective("tencent").getKey());
        assertNull(service.effective("unknown"));
        List<MapProviderSettingVO> list = service.list();
        assertEquals(2, list.size());
        MapProviderSettingVO tencent = list.stream()
                .filter(vo -> "tencent".equals(vo.getProvider())).findFirst().orElseThrow();
        assertTrue(tencent.isConfigured());
        assertEquals("ENV", tencent.getKeySource());
        assertEquals("****", tencent.getKeyMasked());
        assertEquals(100, tencent.getMonthlyQuota());
        assertEquals(0, tencent.getUsedThisMonth());
        assertEquals(100, tencent.getMonthlyRemaining());
        MapProviderSettingVO amap = list.stream()
                .filter(vo -> "amap".equals(vo.getProvider())).findFirst().orElseThrow();
        assertFalse(amap.isConfigured());
        assertEquals("NONE", amap.getKeySource());
        assertEquals(-1, amap.getMonthlyRemaining());
    }

    @Test
    void saveCreatesRowEncryptsKeyAndMarksDbSource() {
        when(settingMapper.selectOne(any())).thenReturn(null);
        when(settingMapper.insert(any(MapProviderSettingPo.class))).thenAnswer(invocation -> {
            MapProviderSettingPo saved = invocation.getArgument(0);
            when(settingMapper.selectList(isNull())).thenReturn(List.of(saved));
            return 1;
        });

        MapProviderSettingVO vo = service.save("tencent", request("db-key-123456", "https://db.tencent", 50, 1), 7L);

        assertEquals("DB", vo.getKeySource());
        assertEquals("db-k****3456", vo.getKeyMasked());
        assertEquals("https://db.tencent", vo.getBaseUrl());
        assertEquals(50, vo.getMonthlyQuota());
        assertEquals(1, vo.getVersion());
        assertEquals(7L, vo.getUpdatedBy());
        ArgumentCaptor<MapProviderSettingPo> captor = ArgumentCaptor.forClass(MapProviderSettingPo.class);
        verify(settingMapper).insert(captor.capture());
        MapProviderSettingPo saved = captor.getValue();
        assertEquals("db-key-123456", cipher.decrypt(saved.getApiKeyCipher()));
        assertEquals(1, saved.getVersion());
    }

    @Test
    void saveKeepsExistingKeyAndIncrementsVersion() {
        MapProviderSettingPo existing = row("tencent", "old-key-123456", "https://old.tencent", 20, 1, 3);
        when(settingMapper.selectOne(any())).thenReturn(existing);
        when(settingMapper.selectList(isNull())).thenReturn(List.of(existing));

        MapProviderSettingVO vo = service.save("tencent", request(null, null, null, null), 8L);

        verify(settingMapper).updateById(existing);
        assertEquals(4, existing.getVersion());
        assertEquals("https://old.tencent", existing.getBaseUrl());
        assertEquals(20, existing.getMonthlyQuota());
        assertEquals(8L, existing.getUpdatedBy());
        assertNotNull(cipher.decrypt(existing.getApiKeyCipher()));
        assertEquals("DB", vo.getKeySource());
    }

    @Test
    void disabledRowDoesNotFallBackToEnvironmentKey() {
        MapProviderSettingPo disabled = row("amap", "db-key-123456", "https://db.amap", 0, 0, 2);
        when(settingMapper.selectList(isNull())).thenReturn(List.of(disabled));
        MapQuotaMonthlyPo usage = new MapQuotaMonthlyPo();
        usage.setUsedCount(5);
        when(monthlyMapper.selectOne(any())).thenReturn(usage);

        service.reload();

        assertNull(service.effective("amap").getKey());
        MapProviderSettingVO vo = service.list().stream()
                .filter(item -> "amap".equals(item.getProvider())).findFirst().orElseThrow();
        assertEquals(0, vo.getStatus());
        assertEquals("NONE", vo.getKeySource());
        assertEquals(5, vo.getUsedThisMonth());
        assertEquals(-1, vo.getMonthlyRemaining());
    }

    @Test
    void reloadFailureKeepsPreviousSnapshotAndUsageFailureIsTolerated() {
        MapProviderSettingPo row = row("tencent", "db-key-123456", "https://db.tencent", 10, 1, 1);
        when(settingMapper.selectList(isNull())).thenReturn(List.of(row));
        service.reload();
        assertEquals("db-key-123456", service.effective("tencent").getKey());

        when(settingMapper.selectList(isNull())).thenThrow(new IllegalStateException("db down"));
        service.reload();
        assertEquals("db-key-123456", service.effective("tencent").getKey());

        when(monthlyMapper.selectOne(any())).thenThrow(new IllegalStateException("quota down"));
        assertEquals(0, service.list().get(0).getUsedThisMonth());
    }

    @Test
    void saveRejectsUnknownProviderAndMissingBaseUrl() {
        assertThrows(BizException.class, () -> service.save("unknown", request("k", "https://x", 1, 1), 1L));
        verify(settingMapper, never()).insert(any(MapProviderSettingPo.class));

        properties.getProviders().get("amap").setBaseUrl("");
        assertThrows(BizException.class, () -> service.save("amap", request("k", null, 1, 1), 1L));
    }

    private static MapProperties.ProviderConfig provider(String key, String baseUrl, int quota) {
        MapProperties.ProviderConfig config = new MapProperties.ProviderConfig();
        config.setKey(key);
        config.setBaseUrl(baseUrl);
        config.setMonthlyQuota(quota);
        return config;
    }

    private static MapProviderSettingSaveRequest request(String apiKey, String baseUrl,
                                                         Integer quota, Integer status) {
        MapProviderSettingSaveRequest request = new MapProviderSettingSaveRequest();
        request.setApiKey(apiKey);
        request.setBaseUrl(baseUrl);
        request.setMonthlyQuota(quota);
        request.setStatus(status);
        return request;
    }

    private MapProviderSettingPo row(String provider, String plainKey, String baseUrl,
                                     int quota, int status, int version) {
        MapProviderSettingPo row = new MapProviderSettingPo();
        row.setProvider(provider);
        row.setApiKeyCipher(cipher.encrypt(plainKey));
        row.setApiKeyMasked(MapSecretCipher.mask(plainKey));
        row.setBaseUrl(baseUrl);
        row.setMonthlyQuota(quota);
        row.setStatus(status);
        row.setVersion(version);
        return row;
    }
}

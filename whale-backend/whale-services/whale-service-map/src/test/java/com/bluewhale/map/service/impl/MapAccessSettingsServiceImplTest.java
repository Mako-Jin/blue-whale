package com.bluewhale.map.service.impl;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.map.dto.MapAccessSettingSaveRequest;
import com.bluewhale.map.po.MapAccessSettingPo;
import com.bluewhale.map.mapper.MapAccessSettingMapper;
import com.bluewhale.map.vo.MapAccessSettingVO;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 调用方 IP 白名单测试：空名单放行、IPv4/IPv6 与 CIDR 命中、保存时严格校验。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class MapAccessSettingsServiceImplTest {

    @Mock
    private MapAccessSettingMapper accessMapper;

    private MapAccessSettingsServiceImpl service;

    @BeforeAll
    static void initTableInfo() {
        TableInfoHelper.initTableInfo(
                new MapperBuilderAssistant(new MybatisConfiguration(), ""), MapAccessSettingPo.class);
    }

    @BeforeEach
    void setUp() {
        service = new MapAccessSettingsServiceImpl(accessMapper);
        when(accessMapper.selectOne(any())).thenReturn(null);
    }

    @Test
    void emptyWhitelistAllowsEveryCaller() {
        service.init();

        assertTrue(service.allowed("10.0.0.1"));
        assertTrue(service.allowed("not-an-ip"));
        MapAccessSettingVO vo = service.get();
        assertEquals(0, vo.getRuleCount());
        assertNull(vo.getIpWhitelist());
        assertNull(vo.getUpdatedBy());
    }

    @Test
    void cidrAndIpv6RulesMatchExpectedClients() {
        when(accessMapper.selectOne(any())).thenReturn(row("# comment\n10.0.0.0/8\n192.168.1.10\n::1"));

        service.init();

        assertTrue(service.allowed("10.1.2.3"));
        assertTrue(service.allowed("192.168.1.10"));
        assertFalse(service.allowed("192.168.1.11"));
        assertTrue(service.allowed("[::1]"));
        assertFalse(service.allowed("  "));
        assertFalse(service.allowed("not-an-ip"));
        assertEquals(3, service.get().getRuleCount());
    }

    @Test
    void invalidRulesAreRejectedOnSave() {
        assertThrows(BizException.class, () -> service.save(request("10.0.0.0/33"), 1L));
        assertThrows(BizException.class, () -> service.save(request("host.example.com"), 1L));
        verify(accessMapper, never()).insert(any(MapAccessSettingPo.class));
        verify(accessMapper, never()).updateById(any(MapAccessSettingPo.class));
    }

    @Test
    void saveCreatesThenUpdatesSingleRow() {
        doAnswer(invocation -> {
            when(accessMapper.selectOne(any())).thenReturn(invocation.getArgument(0));
            return 1;
        }).when(accessMapper).insert(any(MapAccessSettingPo.class));
        MapAccessSettingVO created = service.save(request("10.0.0.0/8"), 7L);

        verify(accessMapper).insert(any(MapAccessSettingPo.class));
        assertEquals(1, created.getRuleCount());
        assertEquals(7L, created.getUpdatedBy());
        assertTrue(service.allowed("10.9.9.9"));

        when(accessMapper.selectOne(any())).thenReturn(row("10.0.0.0/8"));
        MapAccessSettingVO cleared = service.save(request(""), 8L);

        verify(accessMapper).updateById(any(MapAccessSettingPo.class));
        assertEquals(0, cleared.getRuleCount());
        assertTrue(service.allowed("172.16.0.1"));
    }

    @Test
    void loadFailureFailsOpenAndInvalidLineIsSkipped() {
        when(accessMapper.selectOne(any())).thenThrow(new IllegalStateException("db down"));
        service.init();
        assertTrue(service.allowed("1.2.3.4"));

        MapAccessSettingsServiceImpl retry = new MapAccessSettingsServiceImpl(accessMapper);
        doReturn(row("bad-rule\n10.0.0.0/8")).when(accessMapper).selectOne(any());
        retry.init();
        assertTrue(retry.allowed("10.1.1.1"));
        assertFalse(retry.allowed("8.8.8.8"));
    }

    private static MapAccessSettingSaveRequest request(String text) {
        MapAccessSettingSaveRequest request = new MapAccessSettingSaveRequest();
        request.setIpWhitelist(text);
        return request;
    }

    private static MapAccessSettingPo row(String text) {
        MapAccessSettingPo row = new MapAccessSettingPo();
        row.setIpWhitelist(text);
        return row;
    }
}

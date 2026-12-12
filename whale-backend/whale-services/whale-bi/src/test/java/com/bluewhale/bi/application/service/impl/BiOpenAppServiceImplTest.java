package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.command.OpenAppSaveCommand;
import com.bluewhale.bi.config.BiProperties;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.model.BiOpenApp;
import com.bluewhale.bi.domain.repository.BiDatasetRepository;
import com.bluewhale.bi.domain.repository.BiOpenAppRepository;
import com.bluewhale.bi.domain.security.BiSecretCipher;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.tenant.TenantContext;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.LongStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

/**
 * 开放应用保存期白名单校验：归一化、去重、存在性与数量上限。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class BiOpenAppServiceImplTest {

    @Mock
    private BiOpenAppRepository openAppRepository;

    @Mock
    private BiDatasetRepository datasetRepository;

    @Mock
    private BiSecretCipher secretCipher;

    private final BiProperties properties = new BiProperties();

    private BiOpenAppServiceImpl openAppService;

    @BeforeEach
    void setUp() {
        TenantContext.set(1L);
        openAppService = new BiOpenAppServiceImpl(openAppRepository, datasetRepository,
                secretCipher, properties);
    }

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    @Test
    @DisplayName("合法白名单去重并用逗号归一化，写入实体")
    void shouldNormalizeWhitelist() {
        when(secretCipher.encrypt(anyString())).thenReturn("cipher");
        when(datasetRepository.listByIds(any())).thenReturn(List.of(dataset(1001L), dataset(1002L)));

        openAppService.create(command(" 1001, 1002;1001 "));

        ArgumentCaptor<BiOpenApp> captor = ArgumentCaptor.forClass(BiOpenApp.class);
        org.mockito.Mockito.verify(openAppRepository).insert(captor.capture());
        assertEquals("1001,1002", captor.getValue().getDatasetWhitelist());
        assertEquals("TENANT", captor.getValue().getMaxScope());
    }

    @Test
    @DisplayName("空白白名单保存为 null（不限制数据集）")
    void shouldStoreNullForBlankWhitelist() {
        when(secretCipher.encrypt(anyString())).thenReturn("cipher");
        openAppService.create(command("  "));

        ArgumentCaptor<BiOpenApp> captor = ArgumentCaptor.forClass(BiOpenApp.class);
        org.mockito.Mockito.verify(openAppRepository).insert(captor.capture());
        assertNull(captor.getValue().getDatasetWhitelist());
    }

    @Test
    @DisplayName("包含不存在的数据集时拒绝保存")
    void shouldRejectUnknownDataset() {
        when(datasetRepository.listByIds(any())).thenReturn(List.of(dataset(1001L)));

        BizException exception = assertThrows(BizException.class,
                () -> openAppService.create(command("1001,1002")));
        assertEquals(43058, exception.getCode());
        assertTrue(exception.getMessage().contains("1002"));
        org.mockito.Mockito.verify(openAppRepository, org.mockito.Mockito.never()).insert(any());
    }

    @Test
    @DisplayName("非数字或超出 long 范围的 ID 按配置非法拒绝")
    void shouldRejectMalformedDatasetId() {
        BizException notNumber = assertThrows(BizException.class,
                () -> openAppService.create(command("abc")));
        assertEquals(43058, notNumber.getCode());
        BizException overflow = assertThrows(BizException.class,
                () -> openAppService.create(command("9223372036854775808")));
        assertEquals(43058, overflow.getCode());
    }

    @Test
    @DisplayName("白名单超过 200 个数据集时拒绝保存")
    void shouldRejectTooManyDatasets() {
        String whitelist = LongStream.rangeClosed(1, 201)
                .mapToObj(String::valueOf).collect(Collectors.joining(","));
        BizException exception = assertThrows(BizException.class,
                () -> openAppService.create(command(whitelist)));
        assertEquals(43058, exception.getCode());
    }

    /**
     * 构造新建命令。
     *
     * @param whitelist 白名单文本
     * @return 命令
     */
    private OpenAppSaveCommand command(String whitelist) {
        OpenAppSaveCommand command = new OpenAppSaveCommand();
        command.setAppName("open-app-test");
        command.setMaxScope("TENANT");
        command.setDatasetWhitelist(whitelist);
        return command;
    }

    /**
     * 构造数据集。
     *
     * @param id 主键
     * @return 数据集
     */
    private BiDataset dataset(Long id) {
        BiDataset dataset = new BiDataset();
        dataset.setId(id);
        return dataset;
    }
}

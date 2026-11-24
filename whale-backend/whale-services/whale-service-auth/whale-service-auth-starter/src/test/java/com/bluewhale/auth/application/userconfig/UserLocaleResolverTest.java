package com.bluewhale.auth.application.userconfig;

import com.bluewhale.auth.application.model.vo.ConfigBatchItemVO;
import com.bluewhale.auth.application.service.UserConfigBatchService;
import com.bluewhale.auth.application.service.impl.UserLocaleResolverImpl;
import com.bluewhale.common.core.config.UserConfigKeys;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link UserLocaleResolverImpl} 单测：三级回退、两种 JSON 写法与非法值兜底。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class UserLocaleResolverTest {

    @Mock
    private UserConfigBatchService userConfigBatchService;

    @InjectMocks
    private UserLocaleResolverImpl resolver;

    @Test
    @DisplayName("JSON 字符串值归一为 en-US")
    void shouldResolveJsonString() {
        when(userConfigBatchService.batchGet(eq(1L), eq(List.of(101L)), eq(List.of(UserConfigKeys.UI_LOCALE))))
                .thenReturn(List.of(new ConfigBatchItemVO(101L, UserConfigKeys.UI_LOCALE,
                        "\"en-US\"", ConfigBatchItemVO.SOURCE_USER)));

        assertThat(resolver.resolve(1L, 101L)).isEqualTo("en-US");
    }

    @Test
    @DisplayName("JSON 对象 locale 字段生效，租户默认同样可用")
    void shouldResolveObjectAndTenantDefault() {
        when(userConfigBatchService.batchGet(eq(1L), eq(List.of(102L)), eq(List.of(UserConfigKeys.UI_LOCALE))))
                .thenReturn(List.of(new ConfigBatchItemVO(102L, UserConfigKeys.UI_LOCALE,
                        "{\"locale\":\"en-GB\"}", ConfigBatchItemVO.SOURCE_TENANT)));

        assertThat(resolver.resolve(1L, 102L)).isEqualTo("en-US");
    }

    @Test
    @DisplayName("未配置或非法值回落默认中文")
    void shouldFallBackToDefault() {
        when(userConfigBatchService.batchGet(eq(1L), eq(List.of(103L, 104L)), eq(List.of(UserConfigKeys.UI_LOCALE))))
                .thenReturn(List.of(
                        new ConfigBatchItemVO(103L, UserConfigKeys.UI_LOCALE, null, ConfigBatchItemVO.SOURCE_NONE),
                        new ConfigBatchItemVO(104L, UserConfigKeys.UI_LOCALE, "\"fr-FR\"", ConfigBatchItemVO.SOURCE_USER)));

        assertThat(resolver.resolveBatch(1L, List.of(103L, 104L)))
                .containsEntry(103L, "zh-CN")
                .containsEntry(104L, "zh-CN");
    }

    @Test
    @DisplayName("缺租户或用户上下文直接回落默认，不查配置")
    void shouldDefaultWhenContextMissing() {
        assertThat(resolver.resolve(null, 101L)).isEqualTo("zh-CN");
        assertThat(resolver.resolve(1L, null)).isEqualTo("zh-CN");
        assertThat(resolver.resolveBatch(null, List.of(101L))).containsEntry(101L, "zh-CN");
        assertThat(resolver.resolveBatch(1L, List.of())).isEmpty();
    }

    @Test
    @DisplayName("裸标签与批量缺项都按默认补齐")
    void shouldNormalizePlainTagAndFillMissing() {
        when(userConfigBatchService.batchGet(eq(1L), eq(List.of(105L, 106L)), eq(List.of(UserConfigKeys.UI_LOCALE))))
                .thenReturn(List.of(new ConfigBatchItemVO(105L, UserConfigKeys.UI_LOCALE,
                        "en", ConfigBatchItemVO.SOURCE_USER)));

        assertThat(resolver.resolveBatch(1L, List.of(105L, 106L)))
                .containsEntry(105L, "en-US")
                .containsEntry(106L, "zh-CN");
        verify(userConfigBatchService).batchGet(1L, List.of(105L, 106L), List.of(UserConfigKeys.UI_LOCALE));
    }

    @Test
    @DisplayName("批量结果保留入参用户顺序并去重键")
    void shouldKeepInputOrder() {
        when(userConfigBatchService.batchGet(eq(1L), eq(List.of(107L)), eq(List.of(UserConfigKeys.UI_LOCALE))))
                .thenReturn(List.of(new ConfigBatchItemVO(107L, UserConfigKeys.UI_LOCALE,
                        "\"en-US\"", ConfigBatchItemVO.SOURCE_USER)));

        assertThat(resolver.resolveBatch(1L, List.of(107L))).isEqualTo(Map.of(107L, "en-US"));
    }
}

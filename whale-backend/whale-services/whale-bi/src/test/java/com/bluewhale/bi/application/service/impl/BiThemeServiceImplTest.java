package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.command.ThemeSaveCommand;
import com.bluewhale.bi.domain.model.BiTheme;
import com.bluewhale.bi.domain.repository.BiDashboardRepository;
import com.bluewhale.bi.domain.repository.BiThemeRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.tenant.TenantContext;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 主题用例测试：token 校验、默认主题约束、引用保护。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class BiThemeServiceImplTest {

    @Mock
    private BiThemeRepository themeRepository;

    @Mock
    private BiDashboardRepository dashboardRepository;

    @InjectMocks
    private BiThemeServiceImpl themeService;

    @BeforeEach
    void setUp() {
        TenantContext.set(1L);
    }

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    @Test
    void shouldRejectNonObjectTokens() {
        ThemeSaveCommand command = command("{\"color\":");
        command.setCode("dark");
        when(themeRepository.findByCode("dark")).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class, () -> themeService.create(command));
        assertTrue(exception.getMessage().contains("JSON"));
    }

    @Test
    void shouldRejectDisabledDefault() {
        ThemeSaveCommand command = command("{}");
        command.setCode("dark");
        command.setIsDefault(true);
        command.setStatus(0);
        when(themeRepository.findByCode("dark")).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class, () -> themeService.create(command));
        assertTrue(exception.getMessage().contains("默认主题"));
    }

    @Test
    void shouldCreateThemeAndClearOtherDefaults() {
        ThemeSaveCommand command = command("{\"--bi-bg\":\"#0b1220\"}");
        command.setCode("dark");
        command.setIsDefault(true);
        when(themeRepository.findByCode("dark")).thenReturn(Optional.empty());

        themeService.create(command);

        verify(themeRepository).insert(any(BiTheme.class));
        verify(themeRepository).clearDefault(any());
    }

    @Test
    void shouldRejectDeleteDefaultTheme() {
        BiTheme theme = theme(true);
        when(themeRepository.findById(5L)).thenReturn(Optional.of(theme));

        BizException exception = assertThrows(BizException.class, () -> themeService.delete(5L));
        assertTrue(exception.getMessage().contains("默认主题"));
    }

    @Test
    void shouldRejectDeleteReferencedTheme() {
        BiTheme theme = theme(false);
        when(themeRepository.findById(5L)).thenReturn(Optional.of(theme));
        when(dashboardRepository.countByThemeId(5L)).thenReturn(3L);

        BizException exception = assertThrows(BizException.class, () -> themeService.delete(5L));
        assertTrue(exception.getMessage().contains("大屏"));
    }

    /**
     * 构造主题命令。
     *
     * @param tokens token JSON
     * @return 命令
     */
    private ThemeSaveCommand command(String tokens) {
        ThemeSaveCommand command = new ThemeSaveCommand();
        command.setCode("theme");
        command.setName("主题");
        command.setTokensJson(tokens);
        command.setStatus(1);
        return command;
    }

    /**
     * 构造主题。
     *
     * @param isDefault 是否默认
     * @return 主题
     */
    private BiTheme theme(boolean isDefault) {
        BiTheme theme = new BiTheme();
        theme.setId(5L);
        theme.setCode("dark");
        theme.setName("深色");
        theme.setTokensJson("{}");
        theme.setDefault(isDefault);
        theme.setStatus(1);
        theme.setVersion(1L);
        return theme;
    }
}

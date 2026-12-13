package com.bluewhale.auth.infrastructure.bootstrap;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.core.env.Environment;

import java.util.List;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * {@link QaAccountInitializer} 单元测试：开关默认关闭、prod 跳过、缺口令跳过、正常供给。
 *
 * <p>开关默认值是这条链路的安全底线（一旦默认开启，任何环境起服都会建一个已知口令的
 * super_admin），因此用单测钉住「未显式开启时一次库访问都不发生」。</p>
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class QaAccountInitializerTest {

    @Mock
    private QaAccountProvisioner provisioner;

    @Mock
    private Environment environment;

    @InjectMocks
    private QaAccountInitializer initializer;

    /**
     * 开关未开（默认）：不触库
     */
    @Test
    @DisplayName("开关默认关闭：不触库")
    void disabledByDefault() {
        when(environment.getProperty(QaAccountInitializer.PROP_ENABLED, Boolean.class, Boolean.FALSE))
                .thenReturn(Boolean.FALSE);

        initializer.run(null);

        verifyNoInteractions(provisioner);
    }

    /**
     * 开关被打开但同时是 prod：跳过（不建号）
     */
    @Test
    @DisplayName("prod profile：即使开关打开也跳过")
    void skipOnProdProfile() {
        when(environment.getProperty(QaAccountInitializer.PROP_ENABLED, Boolean.class, Boolean.FALSE))
                .thenReturn(Boolean.TRUE);
        when(environment.getActiveProfiles()).thenReturn(new String[]{"prod"});

        initializer.run(null);

        verifyNoInteractions(provisioner);
    }

    /**
     * 开关打开但没给口令：跳过（口令只从环境读，仓库不放默认值）
     */
    @Test
    @DisplayName("缺 QA_ADMIN_PASSWORD：跳过")
    void skipWithoutPassword() {
        when(environment.getProperty(QaAccountInitializer.PROP_ENABLED, Boolean.class, Boolean.FALSE))
                .thenReturn(Boolean.TRUE);
        when(environment.getActiveProfiles()).thenReturn(new String[]{"dev"});
        when(environment.getProperty(QaAccountInitializer.PROP_USERNAME)).thenReturn("qa_admin");
        when(environment.getProperty(QaAccountInitializer.PROP_PASSWORD)).thenReturn("  ");

        initializer.run(null);

        verifyNoInteractions(provisioner);
    }

    /**
     * 正常路径：开关 + 账号口令齐全 → 按同名变量调用供给器，租户覆盖缺失时传 null
     */
    @Test
    @DisplayName("开关+凭据齐全：调用供给器")
    void provisionWhenEnabled() {
        when(environment.getProperty(QaAccountInitializer.PROP_ENABLED, Boolean.class, Boolean.FALSE))
                .thenReturn(Boolean.TRUE);
        when(environment.getActiveProfiles()).thenReturn(new String[]{"dev"});
        when(environment.getProperty(QaAccountInitializer.PROP_USERNAME)).thenReturn("qa_admin");
        when(environment.getProperty(QaAccountInitializer.PROP_PASSWORD)).thenReturn("Qa#2026!pass");
        when(environment.getProperty(QaAccountInitializer.PROP_ROLE)).thenReturn("super_admin");
        when(environment.getProperty(QaAccountInitializer.PROP_TENANT)).thenReturn(null);
        when(provisioner.provision("qa_admin", "Qa#2026!pass", "super_admin", null))
                .thenReturn(List.of("创建用户 qa_admin"));

        initializer.run(null);

        verify(provisioner).provision("qa_admin", "Qa#2026!pass", "super_admin", null);
    }

    /**
     * 供给失败只告警、不阻断启动：本地环境不能因种子失败起不来
     */
    @Test
    @DisplayName("供给失败：异常不外抛")
    void provisionFailureDoesNotBreakStartup() {
        when(environment.getProperty(QaAccountInitializer.PROP_ENABLED, Boolean.class, Boolean.FALSE))
                .thenReturn(Boolean.TRUE);
        when(environment.getActiveProfiles()).thenReturn(new String[]{"dev"});
        when(environment.getProperty(QaAccountInitializer.PROP_USERNAME)).thenReturn("qa_admin");
        when(environment.getProperty(QaAccountInitializer.PROP_PASSWORD)).thenReturn("Qa#2026!pass");
        when(environment.getProperty(QaAccountInitializer.PROP_ROLE)).thenReturn(null);
        when(environment.getProperty(QaAccountInitializer.PROP_TENANT)).thenReturn("not-a-number");
        when(provisioner.provision(anyString(), anyString(), isNull(), isNull()))
                .thenThrow(new QaAccountProvisioner.QaAccountSeedException("角色 super_admin 不存在"));

        initializer.run(null);

        verify(provisioner).provision(anyString(), anyString(), isNull(), isNull());
    }
}

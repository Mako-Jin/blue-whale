package com.bluewhale.auth.infrastructure.bootstrap;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Collections;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link QaAccountProvisioner} 单元测试：建号 / 幂等 / 角色缺失失败关闭。
 *
 * <p>纯 Mockito（mock {@link JdbcTemplate} 与口令编码器），不启动 Spring 上下文、不连库。
 * 断言的是「动作发生了没有」——SQL 的真实可执行性由真机起服覆盖。</p>
 *
 * @author BlueWhale
 */
class QaAccountProvisionerTest {

    private static final String USERNAME = "qa_admin";
    private static final String PASSWORD = "Qa#2026!pass";
    private static final String CIPHER = "$2a$10$unitTestCipherValue";

    private final JdbcTemplate jdbcTemplate = mock(JdbcTemplate.class);
    private final PasswordEncoder passwordEncoder = mock(PasswordEncoder.class);
    private final QaAccountProvisioner provisioner =
            new QaAccountProvisioner(jdbcTemplate, passwordEncoder);

    /**
     * 建号路径：角色存在、账号不存在 → 用户 / 角色关联 / 租户归属三条写语句
     */
    @Test
    @DisplayName("角色存在且账号不存在：建号 + 绑角色 + 登记租户")
    @SuppressWarnings("unchecked")
    void userMissingIsCreated() {
        doReturn(List.of(new QaAccountProvisioner.RoleRow(9L, 1L))).when(jdbcTemplate)
                .query(contains("FROM sys_role"), any(RowMapper.class), any(Object[].class));
        doReturn(Collections.emptyList()).when(jdbcTemplate)
                .query(contains("FROM sys_user WHERE username"), any(RowMapper.class), any(Object[].class));
        doReturn(Collections.emptyList()).when(jdbcTemplate)
                .queryForList(contains("SELECT id FROM sys_user WHERE id >="), eq(Long.class),
                        any(Object[].class));
        doReturn(0).when(jdbcTemplate)
                .queryForObject(contains("FROM sys_user_role"), eq(Integer.class), any(Object[].class));
        doReturn(Collections.emptyList()).when(jdbcTemplate)
                .query(contains("FROM sys_user_tenant"), any(RowMapper.class), any(Object[].class));
        doReturn(100L, 101L).when(jdbcTemplate).queryForObject(contains("MAX(id)"), eq(Long.class));
        when(passwordEncoder.encode(PASSWORD)).thenReturn(CIPHER);

        List<String> actions = provisioner.provision(USERNAME, PASSWORD, null, null);

        assertEquals(3, actions.size(), "应有三条动作：" + actions);
        assertTrue(actions.get(0).contains("创建用户 " + USERNAME), actions.get(0));
        verify(jdbcTemplate).update(contains("INSERT INTO sys_user "),
                eq(QaAccountProvisioner.USER_ID_BASE), eq(1L), eq(USERNAME), eq(CIPHER),
                eq("QA " + USERNAME));
        verify(jdbcTemplate).update(contains("INSERT INTO sys_user_role"), any(), any(), any());
        verify(jdbcTemplate).update(contains("INSERT INTO sys_user_tenant"), any(), any(), any());
        verify(passwordEncoder, times(1)).encode(PASSWORD);
    }

    /**
     * 幂等路径：账号存在、口令一致、角色与租户归属齐全 → 一次写都不做
     */
    @Test
    @DisplayName("账号已就绪：零写入")
    @SuppressWarnings("unchecked")
    void existingReadyUserIsNoOp() {
        doReturn(List.of(new QaAccountProvisioner.RoleRow(9L, 1L))).when(jdbcTemplate)
                .query(contains("FROM sys_role"), any(RowMapper.class), any(Object[].class));
        doReturn(List.of(new QaAccountProvisioner.UserRow(900000101L, 1L, CIPHER, 1, 0, 0)))
                .when(jdbcTemplate)
                .query(contains("FROM sys_user WHERE username"), any(RowMapper.class), any(Object[].class));
        doReturn(1).when(jdbcTemplate)
                .queryForObject(contains("FROM sys_user_role"), eq(Integer.class), any(Object[].class));
        doReturn(List.of(new QaAccountProvisioner.TenantLinkRow(200L, 1))).when(jdbcTemplate)
                .query(contains("FROM sys_user_tenant"), any(RowMapper.class), any(Object[].class));
        when(passwordEncoder.matches(PASSWORD, CIPHER)).thenReturn(true);

        List<String> actions = provisioner.provision(USERNAME, PASSWORD, null, null);

        assertTrue(actions.isEmpty(), "已就绪的账号不应产生动作：" + actions);
        verify(jdbcTemplate, never()).update(anyString(), any(Object[].class));
        verify(passwordEncoder, never()).encode(anyString());
    }

    /**
     * 角色缺失：失败关闭（不猜 id、不建孤儿账号）
     */
    @Test
    @DisplayName("角色缺失：抛异常且不写库")
    @SuppressWarnings("unchecked")
    void missingRoleFailsClosed() {
        doReturn(Collections.emptyList()).when(jdbcTemplate)
                .query(contains("FROM sys_role"), any(RowMapper.class), any(Object[].class));

        QaAccountProvisioner.QaAccountSeedException ex = assertThrows(
                QaAccountProvisioner.QaAccountSeedException.class,
                () -> provisioner.provision(USERNAME, PASSWORD, "no_such_role", null));

        assertTrue(ex.getMessage().contains("no_such_role"), ex.getMessage());
        verify(jdbcTemplate, never()).update(anyString(), any(Object[].class));
    }
}

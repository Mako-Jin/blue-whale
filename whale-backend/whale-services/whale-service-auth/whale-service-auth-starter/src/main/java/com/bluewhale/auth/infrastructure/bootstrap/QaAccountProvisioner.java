package com.bluewhale.auth.infrastructure.bootstrap;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.List;
import java.util.TreeSet;

/**
 * QA 管理员账号供给器（本地/联调环境）：把 {@code scripts/dev/provision-qa-account.py}
 * 的手工动作收敛为启动期幂等操作。
 *
 * <p>背景：{@code deploy/backend/.env} 用 {@code QA_ADMIN_USER} / {@code QA_ADMIN_PASSWORD}
 * 给冒烟脚本提供凭据，但 auth 的 Flyway 迁移里从未有过 {@code INSERT INTO sys_user}
 * ——每个新环境都要手工建一次号，否则全部冒烟脚本 401，而 401 看起来像「口令错了」。
 * 该账号不能做进 Flyway：迁移脚本跨环境共享，明文口令入库等于给私有化交付留后门。</p>
 *
 * <p>口径与脚本一致（脚本保留为「只连库、不起服」的兜底通道）：</p>
 * <ul>
 *   <li>只写 {@code sys_user} / {@code sys_user_role} / {@code sys_user_tenant} 三张表；</li>
 *   <li>用户 id 固定从 {@value #USER_ID_BASE} 起扫空位，避开业务与种子 id；</li>
 *   <li>按角色编码解析角色 id 与租户（不猜 id），缺角色即失败关闭；</li>
 *   <li>口令只在内存里编码成 BCrypt 落库，明文不落库、不打日志；</li>
 *   <li>已存在且哈希与当前口令一致 → 一次写都不做（幂等，重启无副作用）。</li>
 * </ul>
 *
 * @author BlueWhale
 */
@Slf4j
@RequiredArgsConstructor
public class QaAccountProvisioner {

    /** QA 账号固定 id 段起点（与 {@code provision-qa-account.py} 保持一致） */
    static final long USER_ID_BASE = 900_000_101L;

    /** 默认角色编码（super_admin；必要时用 {@code QA_ADMIN_ROLE} 覆盖） */
    static final String DEFAULT_ROLE_CODE = "super_admin";

    /** 角色查询：只接受启用且未删除的角色 */
    private static final String SQL_FIND_ROLE =
            "SELECT id, tenant_id FROM sys_role WHERE role_code=? AND deleted=0 AND status=1";

    /** 账号查询：按用户名（租户内唯一）定位 */
    private static final String SQL_FIND_USER = "SELECT id, tenant_id, password, status, deleted,"
            + " must_change_password FROM sys_user WHERE username=?";

    /** QA id 段已占用 id 列表 */
    private static final String SQL_USED_QA_IDS = "SELECT id FROM sys_user WHERE id >= ? ORDER BY id";

    /** 角色关联判重 */
    private static final String SQL_FIND_USER_ROLE =
            "SELECT COUNT(*) FROM sys_user_role WHERE user_id=? AND role_id=? AND deleted=0";

    /** 角色关联 id 分配（关联表全局 MAX+1，不与用户段 id 混用） */
    private static final String SQL_NEXT_USER_ROLE_ID =
            "SELECT COALESCE(MAX(id), 0) + 1 FROM sys_user_role";

    /** 租户归属查询 */
    private static final String SQL_FIND_USER_TENANT =
            "SELECT id, status FROM sys_user_tenant WHERE user_id=? AND tenant_id=?";

    /** 租户归属 id 分配 */
    private static final String SQL_NEXT_USER_TENANT_ID =
            "SELECT COALESCE(MAX(id), 0) + 1 FROM sys_user_tenant";

    /** JDBC 模板（组合根内直接建，不复用 OAuth 表那套 JdbcOperations 单例） */
    private final JdbcTemplate jdbcTemplate;

    /** 与 auth 登录同一口径的口令编码器（BCrypt） */
    private final PasswordEncoder passwordEncoder;

    /**
     * 建立或校正账号（幂等）。任一环节不满足前置条件时抛出
     * {@link QaAccountSeedException}，由调用方决定是否中断启动。
     *
     * @param username 用户名（来自 {@code QA_ADMIN_USER}）
     * @param password 明文口令（来自 {@code QA_ADMIN_PASSWORD}，只在内存中编码）
     * @param roleCode 角色编码（空值回落 {@value #DEFAULT_ROLE_CODE}）
     * @param tenantOverride 租户覆盖（可为空，默认取角色所属租户）
     * @return 实际执行的动作清单（空列表表示无需变更）
     */
    public List<String> provision(String username, String password, String roleCode, Long tenantOverride) {
        List<String> actions = new ArrayList<>();
        String effectiveRole = StringUtils.hasText(roleCode) ? roleCode : DEFAULT_ROLE_CODE;

        RoleRow role = findRole(effectiveRole);
        if (role == null) {
            throw new QaAccountSeedException(
                    "角色 " + effectiveRole + " 不存在或已停用，可指定 QA_ADMIN_ROLE=tenant_admin 等已有角色");
        }
        long tenantId = tenantOverride != null ? tenantOverride : role.tenantId();

        UserRow user = findUser(username);
        long userId;
        if (user == null) {
            userId = nextFreeUserId();
            String hashed = passwordEncoder.encode(password);
            jdbcTemplate.update(
                    "INSERT INTO sys_user (id, tenant_id, username, password, must_change_password,"
                            + " nickname, status, register_source, registered_at, create_time, update_time,"
                            + " deleted) VALUES (?,?,?,?,0,?,1,'SEED',NOW(),NOW(),NOW(),0)",
                    userId, tenantId, username, hashed, "QA " + username);
            actions.add("创建用户 " + username + "（id=" + userId + ", tenant=" + tenantId + "）");
            user = new UserRow(userId, tenantId, hashed, 1, 0, 0);
        } else {
            userId = user.id();
            if (!passwordMatches(password, user.password())) {
                jdbcTemplate.update(
                        "UPDATE sys_user SET password=?, password_updated_time=NOW(), update_time=NOW()"
                                + " WHERE id=?",
                        passwordEncoder.encode(password), userId);
                actions.add("重设 " + username + " 口令（id=" + userId + "，库内哈希与当前口令不一致）");
            }
            if (user.status() != 1 || user.deleted() != 0) {
                jdbcTemplate.update("UPDATE sys_user SET status=1, deleted=0 WHERE id=?", userId);
                actions.add("恢复账号可用状态（status=" + user.status() + ", deleted=" + user.deleted()
                        + " → 1/0）");
            }
            if (user.tenantId() != tenantId) {
                jdbcTemplate.update("UPDATE sys_user SET tenant_id=? WHERE id=?", tenantId, userId);
                actions.add("归位租户 " + user.tenantId() + " → " + tenantId);
            }
            if (user.mustChangePassword() != 0) {
                jdbcTemplate.update("UPDATE sys_user SET must_change_password=0 WHERE id=?", userId);
                actions.add("清除 must_change_password（冒烟脚本不走过改密流程）");
            }
        }

        if (!roleLinked(userId, role.id())) {
            jdbcTemplate.update(
                    "INSERT INTO sys_user_role (id, user_id, role_id, subject_type, create_time,"
                            + " update_time, deleted) VALUES (?,?,?,'USER',NOW(),NOW(),0)",
                    nextLinkId(SQL_NEXT_USER_ROLE_ID), userId, role.id());
            actions.add("绑定角色 " + effectiveRole + "（role_id=" + role.id() + "）");
        }

        TenantLinkRow link = findTenantLink(userId, tenantId);
        if (link == null) {
            jdbcTemplate.update(
                    "INSERT INTO sys_user_tenant (id, user_id, tenant_id, status, create_time, update_time)"
                            + " VALUES (?,?,?,1,NOW(),NOW())",
                    nextLinkId(SQL_NEXT_USER_TENANT_ID), userId, tenantId);
            actions.add("登记租户归属 tenant=" + tenantId);
        } else if (link.status() != 1) {
            jdbcTemplate.update("UPDATE sys_user_tenant SET status=1 WHERE id=?", link.id());
            actions.add("恢复租户归属可用状态");
        }
        return actions;
    }

    /**
     * 校验明文口令是否与库内哈希一致；非 BCrypt 历史密文按「需重设」处理，不静默跳过
     *
     * @param raw 明文口令
     * @param stored 库内密文
     * @return 一致返回 true
     */
    private boolean passwordMatches(String raw, String stored) {
        if (!StringUtils.hasText(stored)) {
            return false;
        }
        try {
            return passwordEncoder.matches(raw, stored);
        } catch (RuntimeException ex) {
            log.warn("库内口令密文无法按 BCrypt 解析，按需重设处理：{}", ex.getMessage());
            return false;
        }
    }

    /**
     * 解析角色（跨租户：启动期没有租户上下文）
     *
     * @param roleCode 角色编码
     * @return 角色行；不存在返回 null
     */
    private RoleRow findRole(String roleCode) {
        List<RoleRow> rows = jdbcTemplate.query(SQL_FIND_ROLE,
                (rs, index) -> new RoleRow(rs.getLong("id"), rs.getLong("tenant_id")), roleCode);
        return rows.isEmpty() ? null : rows.get(0);
    }

    /**
     * 按用户名定位账号（用户名租户内唯一，此处取第一条以兼容历史重复数据）
     *
     * @param username 用户名
     * @return 用户行；不存在返回 null
     */
    private UserRow findUser(String username) {
        List<UserRow> rows = jdbcTemplate.query(SQL_FIND_USER,
                (rs, index) -> new UserRow(rs.getLong("id"), rs.getLong("tenant_id"),
                        rs.getString("password"), rs.getInt("status"), rs.getInt("deleted"),
                        rs.getInt("must_change_password")),
                username);
        return rows.isEmpty() ? null : rows.get(0);
    }

    /**
     * 在 QA 专用 id 段取第一个空位
     *
     * @return 可用用户 id
     */
    private long nextFreeUserId() {
        List<Long> used = jdbcTemplate.queryForList(SQL_USED_QA_IDS, Long.class, USER_ID_BASE);
        TreeSet<Long> occupied = new TreeSet<>(used);
        long candidate = USER_ID_BASE;
        while (occupied.contains(candidate)) {
            candidate++;
        }
        return candidate;
    }

    /**
     * 判断角色关联是否已存在（删除过的行不算，删过再补回）
     *
     * @param userId 用户 id
     * @param roleId 角色 id
     * @return 已存在返回 true
     */
    private boolean roleLinked(long userId, long roleId) {
        Integer count = jdbcTemplate.queryForObject(SQL_FIND_USER_ROLE, Integer.class, userId, roleId);
        return count != null && count > 0;
    }

    /**
     * 查询租户归属行
     *
     * @param userId 用户 id
     * @param tenantId 租户 id
     * @return 归属行；不存在返回 null
     */
    private TenantLinkRow findTenantLink(long userId, long tenantId) {
        List<TenantLinkRow> rows = jdbcTemplate.query(SQL_FIND_USER_TENANT,
                (rs, index) -> new TenantLinkRow(rs.getLong("id"), rs.getInt("status")), userId, tenantId);
        return rows.isEmpty() ? null : rows.get(0);
    }

    /**
     * 关联表 id 分配
     *
     * @param sql 取 MAX(id)+1 的语句
     * @return 新 id
     */
    private long nextLinkId(String sql) {
        Long next = jdbcTemplate.queryForObject(sql, Long.class);
        return next == null ? 1L : next;
    }

    /**
     * 角色行快照
     *
     * @param id 角色 id
     * @param tenantId 角色所属租户
     */
    record RoleRow(long id, long tenantId) {
    }

    /**
     * 用户行快照
     *
     * @param id 用户 id
     * @param tenantId 归属租户
     * @param password 口令密文
     * @param status 状态（1 启用）
     * @param deleted 逻辑删除标记
     * @param mustChangePassword 强制改密标记
     */
    record UserRow(long id, long tenantId, String password, int status, int deleted,
                          int mustChangePassword) {
    }

    /**
     * 租户归属行快照
     *
     * @param id 关联行 id
     * @param status 状态（1 可用）
     */
    record TenantLinkRow(long id, int status) {
    }

    /**
     * 账号供给前置条件不满足（角色缺失等），由调用方决定是否中断启动
     */
    public static class QaAccountSeedException extends RuntimeException {

        private static final long serialVersionUID = 1L;

        /**
         * 构造异常
         *
         * @param message 原因
         */
        QaAccountSeedException(String message) {
            super(message);
        }
    }
}

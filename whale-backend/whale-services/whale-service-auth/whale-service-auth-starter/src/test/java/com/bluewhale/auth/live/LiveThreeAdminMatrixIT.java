package com.bluewhale.auth.live;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Duration;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * 三员分立登录级矩阵集成测试（真实 MySQL + 已启动的 auth 服务）。
 *
 * <p>前置条件：</p>
 * <ol>
 *   <li>MySQL 可连，{@code bluewhale_auth} 已由 Flyway 迁移到 V36（三员角色与权限矩阵就绪）；</li>
 *   <li>auth 服务已在本机启动（默认 {@code http://127.0.0.1:8081}），Redis 可用。</li>
 * </ol>
 *
 * <p><b>默认跳过</b>：仅在系统属性 {@code -Dwhale.live.http=true} 时执行。</p>
 * <pre>
 * mvn -B -pl whale-services/whale-service-auth/whale-service-auth-starter -am test \
 *     -Dwhale.live.http=true -Dtest=LiveThreeAdminMatrixIT -DfailIfNoTests=false \
 *     -Dwhale.live.mysql.password=&lt;本机密码&gt;
 * </pre>
 *
 * @author BlueWhale
 */
@EnabledIfSystemProperty(named = "whale.live.http", matches = "true")
class LiveThreeAdminMatrixIT {

    /** auth 服务基地址 */
    private static final String BASE_URL = System.getProperty("whale.live.http.base", "http://127.0.0.1:8081");

    /** MySQL 主机 */
    private static final String MYSQL_HOST = System.getProperty("whale.live.mysql.host", "127.0.0.1");

    /** MySQL 端口 */
    private static final String MYSQL_PORT = System.getProperty("whale.live.mysql.port", "3306");

    /** MySQL 账号 */
    private static final String MYSQL_USER = System.getProperty("whale.live.mysql.user", "root");

    /** MySQL 口令 */
    private static final String MYSQL_PASSWORD = System.getProperty("whale.live.mysql.password", "root");

    /** 测试账号库 */
    private static final String MYSQL_DB = System.getProperty("whale.live.mysql.database", "bluewhale_auth");

    /** 测试账号统一口令 */
    private static final String TEST_PASSWORD = "It@123456";

    /** 测试账号用户名前缀（清理用） */
    private static final String USERNAME_PREFIX = "it_three_";

    /** 平台租户 ID（V36 三员角色播种于此） */
    private static final long PLATFORM_TENANT_ID = 1L;

    /** 默认租户编码（登录请求使用） */
    private static final String DEFAULT_TENANT_CODE = "default";

    /** HTTP 客户端 */
    private static final HttpClient HTTP = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5)).build();

    /** JSON 编解码 */
    private static final ObjectMapper JSON = new ObjectMapper();

    /** JDBC 连接串 */
    private static final String DB_URL = "jdbc:mysql://" + MYSQL_HOST + ":" + MYSQL_PORT + "/" + MYSQL_DB
            + "?useUnicode=true&characterEncoding=UTF-8&serverTimezone=Asia/Shanghai"
            + "&useSSL=false&allowPublicKeyRetrieval=true";

    /** 系统管理员账号 */
    private static final String SYS_USER = USERNAME_PREFIX + "sys";

    /** 安全管理员账号 */
    private static final String SEC_USER = USERNAME_PREFIX + "sec";

    /** 安全审计员账号 */
    private static final String AUD_USER = USERNAME_PREFIX + "aud";

    /** 本轮造数主键基准 */
    private static final long ID_BASE = System.currentTimeMillis() * 1000L;

    /**
     * 造三个只持有对应三员角色的账号
     *
     * @throws Exception 建连或造数失败
     */
    @BeforeAll
    static void setUp() throws Exception {
        try (Connection connection = connect()) {
            cleanTestUsers(connection);
            long sysRoleId = requireRoleId(connection, "system_admin");
            long secRoleId = requireRoleId(connection, "security_admin");
            long audRoleId = requireRoleId(connection, "audit_admin");
            createUser(connection, SYS_USER, sysRoleId, ID_BASE + 1);
            createUser(connection, SEC_USER, secRoleId, ID_BASE + 2);
            createUser(connection, AUD_USER, audRoleId, ID_BASE + 3);
        }
    }

    /**
     * 清理本轮造数，避免污染真实环境
     *
     * @throws Exception 建连或清理失败
     */
    @AfterAll
    static void tearDown() throws Exception {
        try (Connection connection = connect()) {
            cleanTestUsers(connection);
        }
    }

    @Test
    @DisplayName("三员登录：权限码矩阵与受保护接口 200/403 均符合职责分离")
    void shouldEnforceThreeAdminMatrixOnLoginAndEndpoints() throws Exception {
        Session sys = login(SYS_USER);
        Session sec = login(SEC_USER);
        Session aud = login(AUD_USER);

        assertThat(sys.roles()).contains("system_admin");
        assertThat(sys.permissions()).contains("sys:user:add", "sys:user:list", "sys:role:list", "sys:dept:add")
                .doesNotContain("sys:role:assign", "sys:permission:add", "sys:audit:log:list",
                        "sys:session:revoke", "sys:tenant:pwdpolicy:edit");

        assertThat(sec.roles()).contains("security_admin");
        assertThat(sec.permissions()).contains("sys:role:assign", "sys:permission:add",
                        "sys:tenant:pwdpolicy:edit", "sys:session:revoke", "sys:user:assign")
                .doesNotContain("sys:user:add", "sys:user:delete", "sys:dept:add", "sys:menu:add",
                        "sys:audit:log:list");

        assertThat(aud.roles()).contains("audit_admin");
        assertThat(aud.permissions()).containsExactlyInAnyOrder("sys:audit:log:list", "sys:login:history:list");

        assertCode(sys.token(), "/user/v1/page?current=1&size=1", 0);
        assertCode(sec.token(), "/user/v1/page?current=1&size=1", 0);
        assertCode(aud.token(), "/user/v1/page?current=1&size=1", 403);

        assertCode(sys.token(), "/role/v1/page?current=1&size=1", 0);
        assertCode(sec.token(), "/role/v1/page?current=1&size=1", 0);
        assertCode(aud.token(), "/role/v1/page?current=1&size=1", 403);

        assertCode(sys.token(), "/permission/v1/page?current=1&size=1", 403);
        assertCode(sec.token(), "/permission/v1/page?current=1&size=1", 0);
        assertCode(aud.token(), "/permission/v1/page?current=1&size=1", 403);

        assertCode(sys.token(), "/session/v1/page?current=1&size=1", 403);
        assertCode(sec.token(), "/session/v1/page?current=1&size=1", 0);
        assertCode(aud.token(), "/session/v1/page?current=1&size=1", 403);
    }

    /**
     * 登录并读取当前用户权限码
     *
     * @param username 用户名
     * @return 登录会话
     * @throws Exception HTTP 调用失败
     */
    private static Session login(String username) throws Exception {
        String body = JSON.writeValueAsString(java.util.Map.of(
                "tenantCode", DEFAULT_TENANT_CODE, "username", username, "password", TEST_PASSWORD));
        HttpRequest request = HttpRequest.newBuilder(URI.create(BASE_URL + "/auth/v1/login"))
                .timeout(Duration.ofSeconds(10))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8))
                .build();
        HttpResponse<String> response = HTTP.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        assertThat(response.statusCode()).as("登录 HTTP 状态，响应=%s", response.body()).isEqualTo(200);
        JsonNode root = JSON.readTree(response.body());
        String token = root.path("data").path("accessToken").asText();
        assertThat(token).as("登录响应缺少 accessToken：%s", response.body()).isNotBlank();

        HttpRequest meRequest = HttpRequest.newBuilder(URI.create(BASE_URL + "/auth/v1/me"))
                .timeout(Duration.ofSeconds(10))
                .header("Authorization", "Bearer " + token)
                .header("X-Tenant-Id", String.valueOf(PLATFORM_TENANT_ID))
                .GET().build();
        HttpResponse<String> meResponse = HTTP.send(meRequest, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        assertThat(meResponse.statusCode()).as("me HTTP 状态，响应=%s", meResponse.body()).isEqualTo(200);
        JsonNode me = JSON.readTree(meResponse.body()).path("data");
        List<String> permissions = JSON.convertValue(me.path("permissions"),
                JSON.getTypeFactory().constructCollectionType(List.class, String.class));
        List<String> roles = JSON.convertValue(me.path("roles"),
                JSON.getTypeFactory().constructCollectionType(List.class, String.class));
        return new Session(token, roles, permissions);
    }

    /**
     * 断言受保护接口的业务响应码：0 放行 / 403 无权限（全局异常处理统一返回 HTTP 200 + 业务码）
     *
     * @param token 访问令牌
     * @param path 请求路径（含查询串）
     * @param expectedCode 期望业务码
     * @throws Exception HTTP 调用失败
     */
    private static void assertCode(String token, String path, int expectedCode) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create(BASE_URL + path))
                .timeout(Duration.ofSeconds(10))
                .header("Authorization", "Bearer " + token)
                .header("X-Tenant-Id", String.valueOf(PLATFORM_TENANT_ID))
                .GET().build();
        HttpResponse<String> response = HTTP.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        int actualCode = JSON.readTree(response.body()).path("code").asInt();
        assertThat(actualCode).as("%s 期望业务码 %s，实际响应=%s", path, expectedCode, response.body())
                .isEqualTo(expectedCode);
    }

    /**
     * 建立数据库连接
     *
     * @return JDBC 连接
     * @throws SQLException 建连失败
     */
    private static Connection connect() throws SQLException {
        return DriverManager.getConnection(DB_URL, MYSQL_USER, MYSQL_PASSWORD);
    }

    /**
     * 查询三员角色主键，缺失时给出明确失败信息
     *
     * @param connection JDBC 连接
     * @param roleCode 角色编码
     * @return 角色主键
     * @throws SQLException 查询失败
     */
    private static long requireRoleId(Connection connection, String roleCode) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT id FROM sys_role WHERE tenant_id = ? AND deleted = 0 AND role_code = ?")) {
            statement.setLong(1, PLATFORM_TENANT_ID);
            statement.setString(2, roleCode);
            try (ResultSet rs = statement.executeQuery()) {
                assertThat(rs.next()).as("缺少三员角色 %s，请先执行 Flyway V36", roleCode).isTrue();
                return rs.getLong(1);
            }
        }
    }

    /**
     * 创建测试用户并绑定角色与租户成员关系
     *
     * @param connection JDBC 连接
     * @param username 用户名
     * @param roleId 角色主键
     * @param sequence 主键偏移
     * @throws SQLException 写入失败
     */
    private static void createUser(Connection connection, String username, long roleId, long sequence)
            throws SQLException {
        long userId = sequence;
        String passwordHash = new BCryptPasswordEncoder().encode(TEST_PASSWORD);
        try (PreparedStatement statement = connection.prepareStatement(
                "INSERT INTO sys_user (id, tenant_id, username, password, must_change_password, nickname, status)"
                        + " VALUES (?, ?, ?, ?, 0, ?, 1)")) {
            statement.setLong(1, userId);
            statement.setLong(2, PLATFORM_TENANT_ID);
            statement.setString(3, username);
            statement.setString(4, passwordHash);
            statement.setString(5, username);
            statement.executeUpdate();
        }
        try (PreparedStatement statement = connection.prepareStatement(
                "INSERT INTO sys_user_role (id, user_id, role_id) VALUES (?, ?, ?)")) {
            statement.setLong(1, sequence + 100);
            statement.setLong(2, userId);
            statement.setLong(3, roleId);
            statement.executeUpdate();
        }
        try (PreparedStatement statement = connection.prepareStatement(
                "INSERT INTO sys_user_tenant (id, user_id, tenant_id, status) VALUES (?, ?, ?, 1)")) {
            statement.setLong(1, sequence + 200);
            statement.setLong(2, userId);
            statement.setLong(3, PLATFORM_TENANT_ID);
            statement.executeUpdate();
        }
    }

    /**
     * 清理测试账号及其关联行
     *
     * @param connection JDBC 连接
     * @throws SQLException 清理失败
     */
    private static void cleanTestUsers(Connection connection) throws SQLException {
        String subQuery = "SELECT id FROM sys_user WHERE username LIKE '" + USERNAME_PREFIX + "%'";
        try (PreparedStatement statement = connection.prepareStatement(
                "DELETE FROM sys_user_role WHERE user_id IN (" + subQuery + ")")) {
            statement.executeUpdate();
        }
        try (PreparedStatement statement = connection.prepareStatement(
                "DELETE FROM sys_user_tenant WHERE user_id IN (" + subQuery + ")")) {
            statement.executeUpdate();
        }
        try (PreparedStatement statement = connection.prepareStatement(
                "DELETE FROM sys_user WHERE username LIKE '" + USERNAME_PREFIX + "%'")) {
            statement.executeUpdate();
        }
    }

    /**
     * 登录会话快照
     *
     * @param token 访问令牌
     * @param roles 角色编码
     * @param permissions 权限码
     */
    private record Session(String token, List<String> roles, List<String> permissions) {
    }
}

package com.bluewhale.common.security.abac;

import com.bluewhale.common.web.WebHeaders;
import com.sun.net.httpserver.HttpServer;
import org.apache.ibatis.executor.statement.StatementHandler;
import org.apache.ibatis.mapping.BoundSql;
import org.apache.ibatis.plugin.Invocation;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.client.RestClient;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import tools.jackson.databind.json.JsonMapper;

import java.io.OutputStream;
import java.lang.reflect.Method;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * {@link AbacRowInterceptor} 单测：顶层 SELECT 条件注入、别名/联表、OR 优先级保护、拒绝全部行、
 * 非目标表/非查询/解析失败保持原样，以及 BoundSql 改写生效。
 *
 * @author BlueWhale
 */
class AbacRowInterceptorTest {

    /** 行级策略快照（与 AbacRowFilterTest 同口径） */
    private static final String SNAPSHOT_BODY = "{\"code\":0,\"message\":\"ok\",\"data\":["
            + "{\"policyCode\":\"crm_read_admin\",\"resourcePattern\":\"data:crm:customer\","
            + "\"action\":\"READ\",\"subjectType\":\"ROLE\",\"subjectValue\":\"tenant_admin\","
            + "\"effect\":\"ALLOW\",\"priority\":10},"
            + "{\"policyCode\":\"crm_read_sales_own\",\"resourcePattern\":\"data:crm:customer\","
            + "\"action\":\"READ\",\"subjectType\":\"ROLE\",\"subjectValue\":\"crm_sales\","
            + "\"effect\":\"ALLOW\",\"conditionJson\":\"{\\\"field\\\":\\\"owner_id\\\","
            + "\\\"op\\\":\\\"EQ\\\",\\\"value\\\":\\\"$user.userId\\\"}\",\"priority\":20},"
            + "{\"policyCode\":\"crm_read_bad_condition\",\"resourcePattern\":\"data:crm:customer\","
            + "\"action\":\"READ\",\"subjectType\":\"ROLE\",\"subjectValue\":\"crm_bad\","
            + "\"effect\":\"ALLOW\",\"conditionJson\":\"{\\\"field\\\":\\\"owner_id\\\","
            + "\\\"op\\\":\\\"LIKE\\\",\\\"value\\\":\\\"x\\\"}\",\"priority\":20}"
            + "]}";

    private HttpServer server;

    private AbacRowInterceptor interceptor;

    @BeforeEach
    void setUp() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/auth/v1/internal/abac/snapshot", exchange -> {
            byte[] resp = SNAPSHOT_BODY.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, resp.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(resp);
            }
        });
        server.start();
        int port = server.getAddress().getPort();
        AbacProperties properties = new AbacProperties();
        properties.setEnabled(true);
        properties.setServiceName("whale-crm");
        properties.setAuthUrl("http://127.0.0.1:" + port);
        RestClient restClient = RestClient.builder().baseUrl("http://127.0.0.1:" + port).build();
        AbacSnapshotHolder holder = new AbacSnapshotHolder(properties, new MockEnvironment(), null,
                restClient, JsonMapper.builder().build());
        assertThat(holder.reload()).isTrue();
        interceptor = new AbacRowInterceptor(new AbacRowFilter(holder, null),
                Map.of("CRM_CUSTOMER", "data:crm:customer"));
    }

    @AfterEach
    void tearDown() {
        RequestContextHolder.resetRequestAttributes();
        if (server != null) {
            server.stop(0);
        }
    }

    private static AbacUserContext user(String userId, String... roles) {
        return new AbacUserContext(userId, Set.of(roles), "10", "1");
    }

    private void bindRequest(String userId, String roles) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader(WebHeaders.USER_ID, userId);
        request.addHeader(WebHeaders.USER_ROLES, roles);
        request.addHeader(WebHeaders.TENANT_ID, "1");
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
    }

    @Test
    @DisplayName("无条件 ALLOW、无策略与未登记表：SQL 原样返回")
    void shouldKeepSqlWhenUnrestrictedOrUntouched() {
        String sql = "SELECT * FROM crm_customer WHERE status = 'A' ORDER BY id LIMIT 10";

        assertThat(interceptor.rewrite(sql, user("1", "tenant_admin"))).isEqualTo(sql);
        assertThat(interceptor.rewrite(sql, user("9", "nobody"))).isEqualTo(sql);
        String other = "SELECT * FROM sys_user WHERE id = 1";
        assertThat(interceptor.rewrite(other, user("7", "crm_sales"))).isEqualTo(other);
    }

    @Test
    @DisplayName("带条件 ALLOW：顶层 WHERE 追加限定列名的行过滤条件，保留排序与分页")
    void shouldAppendPredicateToTopLevelWhere() {
        String sql = "SELECT * FROM crm_customer WHERE status = 'A' ORDER BY id LIMIT 10";

        String rewritten = interceptor.rewrite(sql, user("7", "crm_sales"));

        assertThat(rewritten).contains("crm_customer.owner_id = 7");
        assertThat(rewritten).contains("status = 'A'");
        assertThat(rewritten).contains("ORDER BY id");
        assertThat(rewritten).contains("LIMIT 10");
    }

    @Test
    @DisplayName("既有 WHERE 含 OR：整体加括号后再 AND，避免优先级改变语义")
    void shouldWrapExistingOrCondition() {
        String sql = "SELECT id FROM crm_customer WHERE status = 'A' OR status = 'B'";

        String rewritten = interceptor.rewrite(sql, user("7", "crm_sales"));

        assertThat(rewritten).contains("(status = 'A' OR status = 'B')");
        assertThat(rewritten).contains("crm_customer.owner_id = 7");
    }

    @Test
    @DisplayName("无 WHERE 与表别名：条件直接作为 WHERE 并使用别名限定")
    void shouldUseAliasQualifierWithoutExistingWhere() {
        String sql = "SELECT t.id FROM crm_customer t";

        String rewritten = interceptor.rewrite(sql, user("7", "crm_sales"));

        assertThat(rewritten).contains("WHERE");
        assertThat(rewritten).contains("t.owner_id = 7");
        assertThat(rewritten).doesNotContain("crm_customer.owner_id");
    }

    @Test
    @DisplayName("联表查询：仅目标基表注入条件，其他表不受影响")
    void shouldFilterJoinedTargetTableOnly() {
        String sql = "SELECT c.id FROM crm_customer c JOIN crm_contact ct ON ct.customer_id = c.id "
                + "WHERE c.status = 'A'";

        String rewritten = interceptor.rewrite(sql, user("7", "crm_sales"));

        assertThat(rewritten).contains("c.owner_id = 7");
        assertThat(rewritten).doesNotContain("ct.owner_id");
    }

    @Test
    @DisplayName("无可见行（条件不成立/非法）：注入 1 = 0 拒绝全部行")
    void shouldDenyAllWhenNoScope() {
        String sql = "SELECT * FROM crm_customer WHERE status = 'A'";

        String rewritten = interceptor.rewrite(sql, user("7", "crm_bad"));

        assertThat(rewritten).contains("1 = 0");
    }

    @Test
    @DisplayName("非查询 SQL 与解析失败的 SQL 原样返回（fail-open，不阻断业务）")
    void shouldKeepNonSelectAndUnparseableSql() {
        String update = "UPDATE crm_customer SET name = 'x' WHERE id = 1";
        assertThat(interceptor.rewrite(update, user("7", "crm_sales"))).isEqualTo(update);

        String broken = "SELECT * FROM crm_customer WHERE";
        assertThat(interceptor.rewrite(broken, user("7", "crm_sales"))).isEqualTo(broken);
    }

    @Test
    @DisplayName("intercept：HTTP 上下文下改写 BoundSql.sql；非 HTTP 上下文不改写")
    void shouldRewriteBoundSqlOnlyInHttpContext() throws Throwable {
        Configuration configuration = new Configuration();
        String sql = "SELECT * FROM crm_customer WHERE status = 'A'";
        BoundSql boundSql = new BoundSql(configuration, sql, List.of(), null);
        StatementHandler handler = mock(StatementHandler.class);
        when(handler.getBoundSql()).thenReturn(boundSql);
        Method prepare = StatementHandler.class.getMethod("prepare", Connection.class, Integer.class);
        Invocation invocation = new Invocation(handler, prepare, new Object[]{null, null});

        interceptor.intercept(invocation);
        assertThat(boundSql.getSql()).isEqualTo(sql);

        bindRequest("7", "crm_sales");
        interceptor.intercept(invocation);
        assertThat(boundSql.getSql()).contains("crm_customer.owner_id = 7");
    }
}

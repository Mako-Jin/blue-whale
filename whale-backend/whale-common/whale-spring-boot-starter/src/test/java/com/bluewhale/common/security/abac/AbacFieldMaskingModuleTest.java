package com.bluewhale.common.security.abac;

import com.bluewhale.auth.sdk.annotation.DataField;
import com.bluewhale.auth.sdk.annotation.DataResource;
import com.bluewhale.common.web.WebHeaders;
import com.sun.net.httpserver.HttpServer;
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
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * {@link AbacFieldMaskingModule} 单测：按字段策略对 {@code @DataField} 属性做序列化脱敏/放行。
 *
 * @author BlueWhale
 */
class AbacFieldMaskingModuleTest {

    /** 字段级策略快照：taxNo 对 tenant_admin 放行、对 crm_sales 拒绝；contact 对 crm_sales 拒绝 */
    private static final String SNAPSHOT_BODY = "{\"code\":0,\"message\":\"ok\",\"data\":["
            + "{\"policyCode\":\"crm_customer_taxno_allow_tenant_admin\","
            + "\"resourcePattern\":\"data:crm:customer:taxNo\",\"action\":\"READ\","
            + "\"subjectType\":\"ROLE\",\"subjectValue\":\"tenant_admin\",\"effect\":\"ALLOW\",\"priority\":10},"
            + "{\"policyCode\":\"crm_customer_taxno_deny_crm_sales\","
            + "\"resourcePattern\":\"data:crm:customer:taxNo\",\"action\":\"READ\","
            + "\"subjectType\":\"ROLE\",\"subjectValue\":\"crm_sales\",\"effect\":\"DENY\",\"priority\":20},"
            + "{\"policyCode\":\"crm_customer_contact_deny_crm_sales\","
            + "\"resourcePattern\":\"data:crm:customer:contact\",\"action\":\"READ\","
            + "\"subjectType\":\"ROLE\",\"subjectValue\":\"crm_sales\",\"effect\":\"DENY\",\"priority\":20}"
            + "]}";

    private HttpServer server;

    private JsonMapper mapper;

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
        JsonMapper holderMapper = JsonMapper.builder().build();
        RestClient restClient = RestClient.builder().baseUrl("http://127.0.0.1:" + port).build();
        AbacSnapshotHolder holder = new AbacSnapshotHolder(properties, new MockEnvironment(), null,
                restClient, holderMapper);
        assertThat(holder.reload()).isTrue();
        AbacDecider decider = new AbacDecider(holder, null);
        mapper = JsonMapper.builder().addModule(new AbacFieldMaskingModule(decider)).build();
    }

    @AfterEach
    void tearDown() {
        RequestContextHolder.resetRequestAttributes();
        if (server != null) {
            server.stop(0);
        }
    }

    private void bindRequest(String userId, String roles) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        if (userId != null) {
            request.addHeader(WebHeaders.USER_ID, userId);
        }
        if (roles != null) {
            request.addHeader(WebHeaders.USER_ROLES, roles);
        }
        request.addHeader(WebHeaders.TENANT_ID, "1");
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
    }

    /**
     * 测试用客户视图：声明数据对象与敏感/非敏感字段
     */
    @DataResource(key = "data:crm:customer", name = "客户档案")
    static class CustomerDto {

        /** 普通字段 */
        public String name = "ACME";

        /** 敏感字段（默认掩码 ***） */
        @DataField(key = "taxNo", name = "税号", sensitive = true)
        public String taxNo = "91310000123456789X";

        /** 非敏感字段 */
        @DataField(key = "contact", name = "联系人")
        public String contact = "张三";

        /** 敏感字段（自定义掩码） */
        @DataField(key = "secret", name = "密文", sensitive = true, mask = "###")
        public String secret = "s3cr3t";
    }

    /**
     * 未声明 {@link DataResource} 的类：字段注解不生效
     */
    static class PlainDto {

        /** 未挂数据对象声明的敏感字段 */
        @DataField(key = "token", name = "令牌", sensitive = true)
        public String token = "plain-token";
    }

    @Test
    @DisplayName("命中字段 ALLOW：保留原值；无策略的敏感字段仍按默认脱敏")
    void shouldKeepAllowedFieldAndMaskOthers() {
        bindRequest("1", "tenant_admin");

        String json = mapper.writeValueAsString(new CustomerDto());

        assertThat(json).contains("\"taxNo\":\"91310000123456789X\"");
        assertThat(json).contains("\"secret\":\"###\"");
        assertThat(json).contains("\"contact\":\"张三\"");
        assertThat(json).contains("\"name\":\"ACME\"");
    }

    @Test
    @DisplayName("命中字段 DENY：敏感与非敏感字段均按掩码输出")
    void shouldMaskDeniedFields() {
        bindRequest("2", "crm_sales");

        String json = mapper.writeValueAsString(new CustomerDto());

        assertThat(json).contains("\"taxNo\":\"***\"");
        assertThat(json).contains("\"contact\":\"***\"");
        assertThat(json).contains("\"secret\":\"###\"");
    }

    @Test
    @DisplayName("无字段策略：敏感字段默认脱敏、非敏感字段原样")
    void shouldMaskSensitiveByDefault() {
        bindRequest("3", "crm_analyst");

        String json = mapper.writeValueAsString(new CustomerDto());

        assertThat(json).contains("\"taxNo\":\"***\"");
        assertThat(json).contains("\"contact\":\"张三\"");
        assertThat(json).contains("\"secret\":\"###\"");
    }

    @Test
    @DisplayName("super_admin 与非 HTTP 上下文均不脱敏")
    void shouldNotMaskForSuperAdminOrWithoutRequest() {
        bindRequest("4", "super_admin");
        String superAdminJson = mapper.writeValueAsString(new CustomerDto());
        assertThat(superAdminJson).contains("\"taxNo\":\"91310000123456789X\"");
        assertThat(superAdminJson).contains("\"secret\":\"s3cr3t\"");

        RequestContextHolder.resetRequestAttributes();
        String noRequestJson = mapper.writeValueAsString(new CustomerDto());
        assertThat(noRequestJson).contains("\"taxNo\":\"91310000123456789X\"");
        assertThat(noRequestJson).contains("\"secret\":\"s3cr3t\"");
    }

    @Test
    @DisplayName("未声明数据对象的类不受字段脱敏影响；空值不输出掩码")
    void shouldIgnorePlainClassAndNullValue() {
        bindRequest("2", "crm_sales");

        String plainJson = mapper.writeValueAsString(new PlainDto());
        assertThat(plainJson).contains("\"token\":\"plain-token\"");

        CustomerDto empty = new CustomerDto();
        empty.taxNo = null;
        empty.secret = "";
        String json = mapper.writeValueAsString(empty);
        assertThat(json).contains("\"taxNo\":null");
        assertThat(json).contains("\"secret\":\"\"");
    }
}

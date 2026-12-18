package com.bluewhale.common.security.resource;

import com.sun.net.httpserver.HttpServer;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.PathItem;
import io.swagger.v3.oas.models.Paths;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.json.JsonMapper;

import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * 通用接口文档两态过滤单测（B1 试点服务）。
 *
 * @author BlueWhale
 */
class ApiDocVisibilityCustomizerTest {

    private HttpServer server;

    private final JsonMapper objectMapper = JsonMapper.builder().build();

    @AfterEach
    void tearDown() {
        if (server != null) {
            server.stop(0);
        }
    }

    private ApiDocVisibilityCustomizer customizer(ResourceSnapshotHolder holder, MockEnvironment environment,
                                                  AtomicReference<String> docSettingBody) throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/auth/v1/internal/resource/doc-setting", exchange -> {
            String body = docSettingBody.get();
            byte[] resp = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, resp.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(resp);
            }
        });
        server.start();
        RestClient restClient = RestClient.builder()
                .baseUrl("http://127.0.0.1:" + server.getAddress().getPort()).build();
        return new ApiDocVisibilityCustomizer(holder, environment, restClient, objectMapper, "whale-test");
    }

    private static ResourceSnapshotHolder holderWithRules(boolean loaded, List<ResourceRule> rules) {
        ResourceSnapshotHolder holder = mock(ResourceSnapshotHolder.class);
        when(holder.isLoaded()).thenReturn(loaded);
        when(holder.rules()).thenReturn(rules);
        return holder;
    }

    private static ResourceRule rule(String method, String path, String visibility) {
        return ResourceRule.from("whale-test:" + method + ":" + path, method, path, "PERMISSION", visibility,
                List.of("sys:t:list"), org.springframework.web.util.pattern.PathPatternParser.defaultInstance);
    }

    private static OpenAPI openApiWithPaths(String... paths) {
        OpenAPI openApi = new OpenAPI();
        Paths pathItems = new Paths();
        for (String path : paths) {
            PathItem item = new PathItem();
            item.setGet(new Operation());
            pathItems.addPathItem(path, item);
        }
        openApi.setPaths(pathItems);
        return openApi;
    }

    private static String modeBody(String effectiveMode) {
        return "{\"code\":0,\"data\":{\"docMode\":\"AUTO\",\"effectiveMode\":\"" + effectiveMode + "\"}}";
    }

    @Test
    @DisplayName("ALL：不裁剪任何接口")
    void shouldKeepAllWhenModeAll() throws Exception {
        ResourceSnapshotHolder holder = holderWithRules(true, List.of());
        ApiDocVisibilityCustomizer customizer = customizer(holder, new MockEnvironment(),
                new AtomicReference<>(modeBody("ALL")));
        OpenAPI openApi = openApiWithPaths("/t/v1/internal/a", "/t/v1/public/b");

        customizer.customise(openApi);

        assertThat(openApi.getPaths()).containsKeys("/t/v1/internal/a", "/t/v1/public/b");
    }

    @Test
    @DisplayName("EXTERNAL_ONLY：仅保留 EXTERNAL 资源，未登记接口隐藏并清理空路径项")
    void shouldKeepOnlyExternalResources() throws Exception {
        ResourceSnapshotHolder holder = holderWithRules(true, List.of(
                rule("GET", "/t/v1/public/b", "EXTERNAL"),
                rule("GET", "/t/v1/internal/a", "INTERNAL")));
        ApiDocVisibilityCustomizer customizer = customizer(holder, new MockEnvironment(),
                new AtomicReference<>(modeBody("EXTERNAL_ONLY")));
        OpenAPI openApi = openApiWithPaths("/t/v1/internal/a", "/t/v1/public/b", "/t/v1/unregistered");

        customizer.customise(openApi);

        assertThat(openApi.getPaths()).containsOnlyKeys("/t/v1/public/b");
    }

    @Test
    @DisplayName("文档模式拉取失败：prod 环境回落 EXTERNAL_ONLY，dev 环境回落 ALL")
    void shouldFallbackByProfileWhenDocSettingUnavailable() throws Exception {
        ResourceSnapshotHolder holder = holderWithRules(true, List.of(rule("GET", "/t/v1/public/b", "EXTERNAL")));
        AtomicReference<String> unavailable = new AtomicReference<>("not-json");

        MockEnvironment prod = new MockEnvironment();
        prod.setActiveProfiles("prod");
        OpenAPI prodApi = openApiWithPaths("/t/v1/internal/a", "/t/v1/public/b");
        customizer(holder, prod, unavailable).customise(prodApi);
        assertThat(prodApi.getPaths()).containsOnlyKeys("/t/v1/public/b");

        server.stop(0);
        server = null;

        OpenAPI devApi = openApiWithPaths("/t/v1/internal/a", "/t/v1/public/b");
        customizer(holder, new MockEnvironment(), unavailable).customise(devApi);
        assertThat(devApi.getPaths()).containsKeys("/t/v1/internal/a", "/t/v1/public/b");
    }

    @Test
    @DisplayName("资源快照未加载：EXTERNAL_ONLY 下 fail-closed 清空文档路径")
    void shouldFailClosedWhenSnapshotNotLoaded() throws Exception {
        ResourceSnapshotHolder holder = holderWithRules(false, List.of());
        ApiDocVisibilityCustomizer customizer = customizer(holder, new MockEnvironment(),
                new AtomicReference<>(modeBody("EXTERNAL_ONLY")));
        OpenAPI openApi = openApiWithPaths("/t/v1/public/b");

        customizer.customise(openApi);

        assertThat(openApi.getPaths()).isEmpty();
    }
}

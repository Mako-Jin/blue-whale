package com.bluewhale.im.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.accept.ApiVersionResolver;
import org.springframework.web.accept.PathApiVersionResolver;

import java.util.regex.Pattern;

/**
 * IM 服务 API 版本解析配置：从路径第 2 段的 {@code v{n}} 解析版本号。
 *
 * <p>只对形如 {@code /im/v1/...}、{@code /im/v2/...} 的路径尝试解析，
 * 未命中版本段的请求返回 {@code null}；WebSocket 升级路径 {@code /im/ws}
 * 与 {@code /im/world} 由 {@code WebSocketHandlerRegistry} 注册，保持无版本。</p>
 *
 * @author BlueWhale
 */
@Configuration(proxyBeanMethods = false)
public class ApiVersionConfig {

    /**
     * 版本路径段：im 前缀之后的 v+数字段，可选后续路径。
     *
     * <p>刻意不加 {@code ^} 锚定：{@code pathWithinApplication()} 已去掉 context-path，
     * 现在拿到 {@code /im/v1/...}；若以后改了 context-path 或前面多挂一段前缀，
     * 锚定会让正则整体失配、版本解析静默失效（表现为所有请求都当成无版本）。</p>
     */
    private static final Pattern VERSIONED_PATH = Pattern.compile("/im/v\\d+(/.*)?$");

    /**
     * 注册路径段版本解析器。
     *
     * @return 仅匹配版本化路径的解析器（版本段固定为第 2 段）
     */
    @Bean
    public ApiVersionResolver pathApiVersionResolver() {
        return new PathApiVersionResolver(1,
                requestPath -> VERSIONED_PATH.matcher(requestPath.pathWithinApplication().value()).matches());
    }
}

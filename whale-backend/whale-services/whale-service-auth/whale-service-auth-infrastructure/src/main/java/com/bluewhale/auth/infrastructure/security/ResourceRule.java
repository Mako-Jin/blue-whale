package com.bluewhale.auth.infrastructure.security;

import com.bluewhale.auth.domain.aggregate.ResourceAggregate;
import org.springframework.http.server.PathContainer;
import org.springframework.web.util.pattern.PathPattern;
import org.springframework.web.util.pattern.PathPatternParser;

import java.util.List;

/**
 * 运行期判权规则：由一条启用的 API 资源编译而来。
 *
 * @param resourceKey 资源键
 * @param httpMethod HTTP 方法
 * @param pathPattern 路径模板
 * @param pattern 编译后的 {@link PathPattern}
 * @param accessMode 治理状态（PERMISSION / AUTHENTICATED / WHITELIST / INTERNAL / UNGOVERNED）
 * @param permCodes 绑定权限码列表
 * @author BlueWhale
 */
public record ResourceRule(String resourceKey, String httpMethod, String pathPattern, PathPattern pattern,
                           String accessMode, List<String> permCodes) {

    /**
     * 由资源聚合编译为判权规则
     *
     * @param resource 资源聚合
     * @param parser 路径模板解析器
     * @return 判权规则
     */
    public static ResourceRule from(ResourceAggregate resource, PathPatternParser parser) {
        return new ResourceRule(resource.getResourceKey(), resource.getHttpMethod(), resource.getPathPattern(),
                parser.parse(resource.getPathPattern()), resource.getAccessMode(), List.copyOf(resource.getPermCodes()));
    }

    /**
     * 判断请求方法与路径是否命中本规则
     *
     * @param method HTTP 方法
     * @param requestPath 已解析的请求路径容器
     * @return 命中返回 {@code true}
     */
    public boolean matches(String method, PathContainer requestPath) {
        return httpMethod != null && httpMethod.equalsIgnoreCase(method) && pattern.matches(requestPath);
    }
}

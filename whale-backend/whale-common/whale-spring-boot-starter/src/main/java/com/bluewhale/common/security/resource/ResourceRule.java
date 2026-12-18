package com.bluewhale.common.security.resource;

import org.springframework.http.server.PathContainer;
import org.springframework.web.util.pattern.PathPattern;
import org.springframework.web.util.pattern.PathPatternParser;

import java.util.List;

/**
 * 运行期判权规则：由 auth 下发的启用 API 资源快照项编译而来。
 *
 * @param resourceKey 资源键（{service}:{METHOD}:{pathPattern}）
 * @param httpMethod HTTP 方法
 * @param pathPattern 路径模板
 * @param pattern 编译后的 {@link PathPattern}
 * @param accessMode 治理状态（PERMISSION / AUTHENTICATED / WHITELIST / INTERNAL / UNGOVERNED）
 * @param visibility 可见级别（INTERNAL / EXTERNAL）
 * @param permCodes 绑定权限码列表
 * @author BlueWhale
 */
public record ResourceRule(String resourceKey, String httpMethod, String pathPattern, PathPattern pattern,
                           String accessMode, String visibility, List<String> permCodes) {

    /**
     * 编译一条资源快照项为判权规则
     *
     * @param resourceKey 资源键
     * @param httpMethod HTTP 方法
     * @param pathPattern 路径模板
     * @param accessMode 治理状态
     * @param visibility 可见级别
     * @param permCodes 绑定权限码列表
     * @param parser 路径模板解析器
     * @return 判权规则
     */
    public static ResourceRule from(String resourceKey, String httpMethod, String pathPattern, String accessMode,
                                    String visibility, List<String> permCodes, PathPatternParser parser) {
        return new ResourceRule(resourceKey, httpMethod, pathPattern, parser.parse(pathPattern), accessMode,
                visibility, permCodes == null ? List.of() : List.copyOf(permCodes));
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

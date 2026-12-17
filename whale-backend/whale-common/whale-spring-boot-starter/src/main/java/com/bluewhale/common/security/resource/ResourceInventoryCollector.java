package com.bluewhale.common.security.resource;

import org.springframework.context.ApplicationContext;
import org.springframework.core.env.Environment;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 启动清单采集器：从 {@link RequestMappingHandlerMapping} 反推本服务全部接口资源。
 *
 * <p>只采集本仓库控制器（bean 类型包名以 {@code com.bluewhale.} 开头），过滤掉 Spring 自带的
 * {@code BasicErrorController} 与 Actuator 端点；把路径里的 {@code {version}} 按
 * {@link RequestMappingInfo#getVersionCondition()} 渲染为实际版本号，与构建期清单口径一致。</p>
 *
 * @author BlueWhale
 */
public class ResourceInventoryCollector {

    /** 本仓库包前缀：过滤框架自带控制器 */
    private static final String REPO_PACKAGE_PREFIX = "com.bluewhale.";

    private final ApplicationContext applicationContext;
    private final Environment environment;

    /**
     * 构造采集器
     *
     * @param applicationContext Spring 上下文（用于获取全部 RequestMappingHandlerMapping）
     * @param environment 环境（读取 spring.application.name）
     */
    public ResourceInventoryCollector(ApplicationContext applicationContext, Environment environment) {
        this.applicationContext = applicationContext;
        this.environment = environment;
    }

    /**
     * 采集本服务接口资源清单
     *
     * @return 去重并按资源键排序的资源列表
     */
    public List<ResourceReportItem> collect() {
        String serviceName = environment.getProperty("spring.application.name", "");
        if (!StringUtils.hasText(serviceName)) {
            return List.of();
        }
        String normalizedService = serviceName.trim();
        Map<String, ResourceReportItem> items = new LinkedHashMap<>();
        Map<String, RequestMappingHandlerMapping> mappings =
                applicationContext.getBeansOfType(RequestMappingHandlerMapping.class);
        for (RequestMappingHandlerMapping mapping : mappings.values()) {
            for (Map.Entry<RequestMappingInfo, HandlerMethod> entry : mapping.getHandlerMethods().entrySet()) {
                collectEntry(normalizedService, entry.getKey(), entry.getValue(), items);
            }
        }
        return items.values().stream()
                .sorted((a, b) -> a.resourceKey().compareTo(b.resourceKey()))
                .toList();
    }

    /**
     * 采集单个处理器映射
     *
     * @param serviceName 服务名
     * @param info 映射信息
     * @param handler 处理器方法
     * @param items 结果容器（按资源键去重）
     */
    private void collectEntry(String serviceName, RequestMappingInfo info, HandlerMethod handler,
                              Map<String, ResourceReportItem> items) {
        Class<?> beanType = handler.getBeanType();
        Package beanPackage = beanType.getPackage();
        if (beanPackage == null || !beanPackage.getName().startsWith(REPO_PACKAGE_PREFIX)) {
            return;
        }
        Set<RequestMethod> methods = info.getMethodsCondition().getMethods();
        Set<String> patterns = info.getPatternValues();
        if (methods.isEmpty() || patterns.isEmpty()) {
            return;
        }
        String version = resolveVersion(info);
        String resourceName = truncate(beanType.getSimpleName() + "#" + handler.getMethod().getName(), 128);
        for (String pattern : patterns) {
            String path = renderPath(pattern, version);
            for (RequestMethod verb : methods) {
                String method = verb.name();
                String key = serviceName + ":" + method + ":" + path;
                items.putIfAbsent(key, new ResourceReportItem(key, "API", null, method, path, resourceName));
            }
        }
    }

    /**
     * 解析映射声明的 API 版本号
     *
     * @param info 映射信息
     * @return 版本号（未声明时为空串）
     */
    private String resolveVersion(RequestMappingInfo info) {
        try {
            if (info.getVersionCondition() != null) {
                String version = info.getVersionCondition().getVersion();
                return version == null ? "" : version;
            }
        } catch (RuntimeException e) {
            return "";
        }
        return "";
    }

    /**
     * 渲染路径模板中的 {@code {version}} 占位
     *
     * @param pattern 原始路径模板
     * @param version 版本号
     * @return 渲染后的路径模板
     */
    private String renderPath(String pattern, String version) {
        if (!pattern.contains("{version}")) {
            return pattern;
        }
        String rendered = version == null || version.isBlank() ? "1" : version;
        return pattern.replace("{version}", rendered);
    }

    /**
     * 截断超长文本
     *
     * @param value 原始文本
     * @param maxLength 最大长度
     * @return 截断后的文本
     */
    private String truncate(String value, int maxLength) {
        return value.length() <= maxLength ? value : value.substring(0, maxLength);
    }
}

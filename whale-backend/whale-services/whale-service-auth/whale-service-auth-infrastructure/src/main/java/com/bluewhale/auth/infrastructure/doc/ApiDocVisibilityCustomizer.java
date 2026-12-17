package com.bluewhale.auth.infrastructure.doc;

import com.bluewhale.auth.domain.aggregate.ResourceAggregate;
import com.bluewhale.auth.domain.repository.ResourceRepository;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.PathItem;
import lombok.extern.slf4j.Slf4j;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.util.HashSet;
import java.util.Iterator;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * 接口文档两态过滤：按生效文档模式裁剪本服务 {@code /v3/api-docs} 的接口集合。
 *
 * <p>两态口径（{@code sys_api_doc_setting.doc_mode} + 部署环境 + 单资源 {@code visibility}）：</p>
 * <ul>
 *   <li>{@code AUTO}：prod profile（或 {@code whale.api-doc.external-only=true}）按 {@code EXTERNAL_ONLY}，
 *       其余环境按 {@code ALL}；</li>
 *   <li>{@code EXTERNAL_ONLY}：只保留 {@code visibility=EXTERNAL} 且启用的 API 资源，未登记资源一律隐藏（fail-closed）；</li>
 *   <li>{@code ALL}：不做裁剪，内部联调可见全部接口。</li>
 * </ul>
 *
 * <p>资源键口径与构建期清单一致：{@code {service}:{METHOD}:{pathPattern}}；文档路径与路径模板按
 * {@code METHOD + 空格 + 路径} 匹配。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@ConditionalOnClass(OpenApiCustomizer.class)
public class ApiDocVisibilityCustomizer implements OpenApiCustomizer {

    /** 接口文档模式设置键（与 {@code sys_api_doc_setting.setting_key} 一致） */
    private static final String DOC_MODE_KEY = "doc_mode";

    /** 生产环境标识 */
    private static final String PROD_PROFILE = "prod";

    /** 正式环境只出对外接口的显式开关 */
    private static final String EXTERNAL_ONLY_PROPERTY = "whale.api-doc.external-only";

    private final ResourceRepository resourceRepository;
    private final Environment environment;
    private final String serviceName;

    /**
     * 构造文档两态过滤器
     *
     * @param resourceRepository 资源仓储（读取文档设置与资源可见级别）
     * @param environment Spring 环境（判定 prod）
     * @param serviceName 当前服务名（资源键归属服务）
     */
    public ApiDocVisibilityCustomizer(ResourceRepository resourceRepository, Environment environment,
                                      @Value("${spring.application.name:whale-service-auth}") String serviceName) {
        this.resourceRepository = resourceRepository;
        this.environment = environment;
        this.serviceName = serviceName;
    }

    @Override
    public void customise(OpenAPI openApi) {
        if (openApi == null || openApi.getPaths() == null || openApi.getPaths().isEmpty()) {
            return;
        }
        String effective = effectiveDocMode();
        if (ResourceAggregate.DOC_MODE_ALL.equals(effective)) {
            return;
        }
        Set<String> externalEndpoints;
        try {
            externalEndpoints = externalEndpointKeys();
        } catch (RuntimeException e) {
            // 无法确认对外可见集合时 fail-closed：隐藏全部接口，避免内部接口泄漏到正式文档
            log.warn("接口文档裁剪失败（fail-closed 清空文档路径）: service={}", serviceName, e);
            openApi.getPaths().clear();
            return;
        }
        int removed = 0;
        Iterator<Map.Entry<String, PathItem>> pathIt = openApi.getPaths().entrySet().iterator();
        while (pathIt.hasNext()) {
            Map.Entry<String, PathItem> entry = pathIt.next();
            String path = entry.getKey();
            PathItem pathItem = entry.getValue();
            if (pathItem == null) {
                pathIt.remove();
                continue;
            }
            Map<PathItem.HttpMethod, Operation> operations = pathItem.readOperationsMap();
            for (PathItem.HttpMethod method : Set.copyOf(operations.keySet())) {
                if (!externalEndpoints.contains(endpointKey(method.name(), path))) {
                    clearOperation(pathItem, method);
                    removed++;
                }
            }
            if (pathItem.readOperationsMap().isEmpty()) {
                pathIt.remove();
            }
        }
        log.debug("接口文档两态裁剪完成: service={}, effectiveMode={}, removedOperations={}",
                serviceName, effective, removed);
    }

    /**
     * 计算生效文档模式（{@code AUTO} 按部署环境展开）
     *
     * @return {@code EXTERNAL_ONLY} 或 {@code ALL}
     */
    String effectiveDocMode() {
        String configured;
        try {
            configured = resourceRepository.findSetting(DOC_MODE_KEY).orElse(ResourceAggregate.DOC_MODE_AUTO);
            configured = ResourceAggregate.requireValidDocMode(configured);
        } catch (RuntimeException e) {
            log.warn("读取接口文档模式失败，按 AUTO 处理: service={}", serviceName, e);
            configured = ResourceAggregate.DOC_MODE_AUTO;
        }
        if (ResourceAggregate.DOC_MODE_AUTO.equals(configured)) {
            return isProdEnvironment()
                    ? ResourceAggregate.DOC_MODE_EXTERNAL_ONLY : ResourceAggregate.DOC_MODE_ALL;
        }
        return configured;
    }

    /**
     * 查询本服务允许对外展示的接口键集合（仅启用的 EXTERNAL API 资源）
     *
     * @return {@code METHOD + 空格 + 归一化路径} 集合
     */
    private Set<String> externalEndpointKeys() {
        Set<String> external = new HashSet<>();
        for (ResourceAggregate resource : resourceRepository.findEnabledByService(serviceName)) {
            if (!ResourceAggregate.TYPE_API.equals(resource.getResourceType())
                    || !ResourceAggregate.VISIBILITY_EXTERNAL.equals(resource.getVisibility())
                    || !resource.isEnabled()) {
                continue;
            }
            if (resource.getHttpMethod() == null || resource.getPathPattern() == null) {
                continue;
            }
            external.add(endpointKey(resource.getHttpMethod(), resource.getPathPattern()));
        }
        return external;
    }

    /**
     * 构造接口匹配键：统一大写方法与归一化路径
     *
     * @param method HTTP 方法
     * @param path 路径（文档路径或资源路径模板）
     * @return 匹配键
     */
    private static String endpointKey(String method, String path) {
        return method.toUpperCase(Locale.ROOT) + " " + normalizePath(path);
    }

    /**
     * 归一化路径：把未展开的版本占位 {@code v{version}} 视为 {@code v1}，并去掉末尾多余斜杠
     *
     * @param path 原始路径
     * @return 归一化路径
     */
    static String normalizePath(String path) {
        if (path == null) {
            return "";
        }
        String normalized = path.replace("v{version}", "v1");
        if (normalized.length() > 1 && normalized.endsWith("/")) {
            normalized = normalized.substring(0, normalized.length() - 1);
        }
        return normalized;
    }

    /**
     * 移除 PathItem 上的指定方法操作
     *
     * @param pathItem 路径项
     * @param method HTTP 方法
     */
    private static void clearOperation(PathItem pathItem, PathItem.HttpMethod method) {
        switch (method) {
            case GET -> pathItem.setGet(null);
            case PUT -> pathItem.setPut(null);
            case POST -> pathItem.setPost(null);
            case DELETE -> pathItem.setDelete(null);
            case OPTIONS -> pathItem.setOptions(null);
            case HEAD -> pathItem.setHead(null);
            case PATCH -> pathItem.setPatch(null);
            case TRACE -> pathItem.setTrace(null);
            default -> {
            }
        }
    }

    /**
     * 判断当前部署是否为正式环境（prod profile 或显式开关）
     *
     * @return 正式环境返回 {@code true}
     */
    private boolean isProdEnvironment() {
        for (String profile : environment.getActiveProfiles()) {
            if (PROD_PROFILE.equalsIgnoreCase(profile)) {
                return true;
            }
        }
        Boolean externalOnly = environment.getProperty(EXTERNAL_ONLY_PROPERTY, Boolean.class);
        return Boolean.TRUE.equals(externalOnly);
    }
}

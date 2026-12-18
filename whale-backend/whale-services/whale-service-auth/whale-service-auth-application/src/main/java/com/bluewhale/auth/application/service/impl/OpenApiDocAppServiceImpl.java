package com.bluewhale.auth.application.service.impl;

import com.bluewhale.auth.application.model.vo.OpenApiDocVO;
import com.bluewhale.auth.application.model.vo.OpenApiServiceVO;
import com.bluewhale.auth.application.port.OpenApiDocFetcher;
import com.bluewhale.auth.application.service.OpenApiDocAppService;
import com.bluewhale.auth.application.service.ResourceAppService;
import com.bluewhale.auth.domain.aggregate.ResourceAggregate;
import com.bluewhale.auth.domain.repository.ResourceRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * 接口文档聚合应用服务实现：服务列表 + 按服务拉取 {@code /v3/api-docs} + 文档两态裁剪。
 *
 * <p>两态口径与各服务 {@code ApiDocVisibilityCustomizer} 一致：{@code ALL} 全量返回；
 * {@code EXTERNAL_ONLY} 只保留 {@code visibility=EXTERNAL} 的启用 API 资源，未登记接口一律隐藏
 * （fail-closed）。原始文档由 {@link OpenApiDocFetcher} 按需缓存，裁剪每次按最新资源计算，
 * 因此管理员调整可见级别后刷新页面立即生效。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class OpenApiDocAppServiceImpl implements OpenApiDocAppService {

    /** OpenAPI 文档中的 HTTP 方法键（小写） */
    private static final Set<String> HTTP_METHOD_KEYS = Set.of(
            "get", "put", "post", "delete", "options", "head", "patch", "trace");

    private final ResourceRepository resourceRepository;

    private final ResourceAppService resourceAppService;

    private final OpenApiDocFetcher openApiDocFetcher;

    /**
     * 列出已登记 API 资源的服务
     *
     * @return 服务列表（按服务名升序）
     */
    @Override
    public List<OpenApiServiceVO> listServices() {
        return resourceRepository.countEnabledApiByService().entrySet().stream()
                .map(entry -> new OpenApiServiceVO(entry.getKey(), entry.getValue()))
                .toList();
    }

    /**
     * 查询指定服务聚合后的 OpenAPI 文档（按当前生效文档模式裁剪）
     *
     * @param serviceName 服务名
     * @return 聚合文档视图对象
     */
    @Override
    public OpenApiDocVO getDoc(String serviceName) {
        if (!StringUtils.hasText(serviceName)) {
            throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "auth.resource.service-required", "服务名不能为空");
        }
        String normalizedService = serviceName.trim();
        if (!resourceRepository.countEnabledApiByService().containsKey(normalizedService)) {
            throw new BizException(ErrorCode.NOT_FOUND.getCode(), "auth.resource.service-not-found",
                    "服务未登记接口资源：" + normalizedService);
        }
        String effectiveMode = resourceAppService.getDocSetting().effectiveMode();
        Map<String, Object> document = openApiDocFetcher.fetch(normalizedService);
        Map<String, Object> result = ResourceAggregate.DOC_MODE_EXTERNAL_ONLY.equals(effectiveMode)
                ? filterExternalOnly(document, normalizedService)
                : document;
        return new OpenApiDocVO(normalizedService, effectiveMode, result);
    }

    /**
     * 按 {@code EXTERNAL_ONLY} 口径裁剪文档 paths（仅保留启用的 EXTERNAL API 资源）
     *
     * @param document 原始 OpenAPI 文档
     * @param serviceName 服务名
     * @return 裁剪后的文档（不修改入参）
     */
    private Map<String, Object> filterExternalOnly(Map<String, Object> document, String serviceName) {
        Set<String> allowed = externalEndpointKeys(serviceName);
        Map<String, Object> copied = new LinkedHashMap<>(document);
        Object rawPaths = document.get("paths");
        if (!(rawPaths instanceof Map<?, ?> paths)) {
            return copied;
        }
        Map<String, Object> filteredPaths = new LinkedHashMap<>();
        for (Map.Entry<?, ?> entry : paths.entrySet()) {
            String path = String.valueOf(entry.getKey());
            if (!(entry.getValue() instanceof Map<?, ?> rawPathItem)) {
                continue;
            }
            Map<String, Object> pathItem = new LinkedHashMap<>();
            boolean hasOperation = false;
            for (Map.Entry<?, ?> operationEntry : rawPathItem.entrySet()) {
                String key = String.valueOf(operationEntry.getKey());
                if (HTTP_METHOD_KEYS.contains(key.toLowerCase(Locale.ROOT))) {
                    if (!allowed.contains(endpointKey(key, path))) {
                        continue;
                    }
                    hasOperation = true;
                }
                pathItem.put(key, operationEntry.getValue());
            }
            if (hasOperation) {
                filteredPaths.put(path, pathItem);
            }
        }
        copied.put("paths", filteredPaths);
        return copied;
    }

    /**
     * 查询某服务允许对外展示的接口键集合（仅启用的 EXTERNAL API 资源）
     *
     * @param serviceName 服务名
     * @return {@code METHOD + 空格 + 归一化路径} 集合
     */
    private Set<String> externalEndpointKeys(String serviceName) {
        Set<String> external = new HashSet<>();
        for (ResourceAggregate resource : resourceRepository.findEnabledByService(serviceName)) {
            if (!ResourceAggregate.TYPE_API.equals(resource.getResourceType())
                    || !ResourceAggregate.VISIBILITY_EXTERNAL.equals(resource.getVisibility())
                    || !resource.isEnabled()) {
                continue;
            }
            if (!StringUtils.hasText(resource.getHttpMethod()) || !StringUtils.hasText(resource.getPathPattern())) {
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
    private static String normalizePath(String path) {
        if (path == null) {
            return "";
        }
        String normalized = path.replace("v{version}", "v1");
        if (normalized.length() > 1 && normalized.endsWith("/")) {
            normalized = normalized.substring(0, normalized.length() - 1);
        }
        return normalized;
    }
}

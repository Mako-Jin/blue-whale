package com.bluewhale.pdm.document.client;

import com.bluewhale.common.internaltoken.InternalTokenSupport;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cloud.client.ServiceInstance;
import org.springframework.cloud.client.discovery.DiscoveryClient;
import org.springframework.stereotype.Component;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * auth 数据范围内网客户端
 *
 * <p>PDM 的 DEPT 主体 ACL 需要当前用户的可见部门集合；网关未注入部门头，
 * 因此复用 auth 已开放的 {@code /user/v1/internal/{id}/data-scope}。
 * 解析失败按空集合降级：DEPT 规则不命中，但不会阻塞 OWNER/ROLE 等既有判定。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class PdmDeptScopeClient {

    /** auth 服务名 */
    private static final String SERVICE_NAME = "whale-service-auth";

    /** 数据范围内网路径 */
    private static final String PATH = "/user/v1/internal/{id}/data-scope";

    private final DiscoveryClient discoveryClient;

    /**
     * 查询用户可见部门集合
     *
     * @param userId 用户 ID
     * @return 部门 ID 集合；不可用时返回空集合
     */
    public Set<Long> deptIds(Long userId) {
        if (userId == null) {
            return Set.of();
        }
        try {
            Map<?, ?> response = InternalTokenSupport.restClient()
                    .get()
                    .uri(baseUrl() + PATH, userId)
                    .retrieve()
                    .body(Map.class);
            return parseDeptIds(response);
        } catch (RuntimeException ex) {
            log.warn("PDM 解析用户可见部门失败，DEPT 规则按不命中处理: userId={}, error={}",
                    userId, ex.getMessage());
            return Set.of();
        }
    }

    /**
     * 解析数据范围响应中的部门集合
     *
     * @param response auth 响应信封
     * @return 部门 ID 集合
     */
    private Set<Long> parseDeptIds(Map<?, ?> response) {
        if (response == null) {
            return Set.of();
        }
        Object code = response.get("code");
        if (code instanceof Number number && number.intValue() != 0) {
            return Set.of();
        }
        if (!(response.get("data") instanceof Map<?, ?> data)) {
            return Set.of();
        }
        Set<Long> deptIds = new LinkedHashSet<>();
        if (data.get("deptIds") instanceof List<?> values) {
            for (Object value : values) {
                Long id = toLong(value);
                if (id != null) {
                    deptIds.add(id);
                }
            }
        }
        if (deptIds.isEmpty()) {
            Long deptId = toLong(data.get("deptId"));
            if (deptId != null) {
                deptIds.add(deptId);
            }
        }
        return Set.copyOf(deptIds);
    }

    /**
     * 对象转长整型
     *
     * @param value 原始值
     * @return 长整型，无法解析时返回 {@code null}
     */
    private Long toLong(Object value) {
        if (value instanceof Number number) {
            return number.longValue();
        }
        if (value == null) {
            return null;
        }
        try {
            return Long.valueOf(String.valueOf(value));
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    /**
     * 解析 auth 实例地址
     *
     * @return 服务基地址
     */
    private String baseUrl() {
        List<ServiceInstance> instances = discoveryClient.getInstances(SERVICE_NAME);
        if (instances.isEmpty()) {
            throw new IllegalStateException("数据范围服务不可用：" + SERVICE_NAME);
        }
        return instances.get(0).getUri().toString();
    }
}

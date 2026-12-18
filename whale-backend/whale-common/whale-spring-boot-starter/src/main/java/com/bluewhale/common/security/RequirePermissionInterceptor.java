package com.bluewhale.common.security;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.security.resource.ResourceRule;
import com.bluewhale.common.security.resource.ResourceSnapshotHolder;
import com.bluewhale.common.web.WebHeaders;
import io.micrometer.core.instrument.MeterRegistry;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.util.StringUtils;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;

import java.util.Optional;
import java.util.Set;

/**
 * 通用 {@link RequirePermission} 权限拦截器（AUTH-06 / B1 资源驱动）。
 *
 * <p><b>注解路径（默认，{@code whale.permission.resource-driven.enabled=false}）</b>：无
 * {@link RequirePermission} 注解或注解 {@code value} 为空 → 直接放行；读取权限码头
 * {@code whale.permission.header.codes-header}（缺省回落 {@code X-User-Roles}），集合含
 * {@code super_admin} 或含注解 {@code value} → 放行；否则抛 {@link BizException}
 * ({@link ErrorCode#FORBIDDEN})，由 {@code GlobalExceptionHandler} 返回 403。</p>
 *
 * <p><b>资源驱动路径（灰度，{@code whale.permission.resource-driven.enabled=true}）</b>：按
 * 「HTTP 方法 + 请求路径」匹配本地资源快照（{@link ResourceSnapshotHolder}，由 auth 下发
 * {@code sys_resource} 编译的 {@code PathPattern}），按治理状态判定：</p>
 * <ul>
 *   <li>{@code PERMISSION}：权限码头含 {@code super_admin} 或任一绑定权限码 → 放行；</li>
 *   <li>{@code AUTHENTICATED}：要求网关注入 {@code X-User-Id}（已登录主体）；</li>
 *   <li>{@code WHITELIST}/{@code INTERNAL}：放行（白名单由网关、内网由令牌过滤器治理）；</li>
 *   <li>{@code UNGOVERNED}：fail-closed 403；</li>
 *   <li>带非空 {@code @RequirePermission} 的接口缺资源行、或资源绑定与注解不一致 → fail-closed 403。</li>
 * </ul>
 *
 * <p><b>快照未加载成功时回落注解路径</b>（auth 未起/网络抖动）：避免因权限服务不可用导致业务服务
 * 已登录接口全量 403；快照一旦加载成功即按资源驱动 fail-closed 判定。</p>
 *
 * <p><b>fail-closed</b>：权限码头缺失/为空时集合为空 → 拒绝（可用性让位于安全）。</p>
 *
 * @author BlueWhale
 */
@Slf4j
public class RequirePermissionInterceptor implements HandlerInterceptor {

    /** 内置超级管理员角色 code，拥有全部权限 */
    public static final String SUPER_ADMIN = "super_admin";

    /** 资源驱动判权指标名 */
    static final String METRIC_NAME = "whale.permission.resource";

    /** 资源治理状态：绑定权限码 */
    private static final String MODE_PERMISSION = "PERMISSION";
    /** 资源治理状态：仅需登录 */
    private static final String MODE_AUTHENTICATED = "AUTHENTICATED";
    /** 资源治理状态：网关白名单 */
    private static final String MODE_WHITELIST = "WHITELIST";
    /** 资源治理状态：内网令牌 */
    private static final String MODE_INTERNAL = "INTERNAL";
    /** 资源治理状态：未治理 */
    private static final String MODE_UNGOVERNED = "UNGOVERNED";

    private final PermissionHeaderProperties properties;
    private final ResourceDrivenProperties resourceDrivenProperties;
    private final ResourceSnapshotHolder snapshotHolder;
    private final MeterRegistry meterRegistry;

    /**
     * 构造权限码头拦截器（仅注解路径，兼容既有装配与单测）
     *
     * @param properties 权限码头判定配置
     */
    public RequirePermissionInterceptor(PermissionHeaderProperties properties) {
        this(properties, null, null, null);
    }

    /**
     * 构造权限拦截器（注解路径 + 资源驱动路径）
     *
     * @param properties 权限码头判定配置
     * @param resourceDrivenProperties 资源驱动判权配置（可空）
     * @param snapshotHolder 本地资源快照（可空；为空时回落注解路径）
     * @param meterRegistry 指标注册表（可空）
     */
    public RequirePermissionInterceptor(PermissionHeaderProperties properties,
                                        ResourceDrivenProperties resourceDrivenProperties,
                                        ResourceSnapshotHolder snapshotHolder, MeterRegistry meterRegistry) {
        this.properties = properties;
        this.resourceDrivenProperties = resourceDrivenProperties;
        this.snapshotHolder = snapshotHolder;
        this.meterRegistry = meterRegistry;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (!(handler instanceof HandlerMethod handlerMethod)) {
            return true;
        }
        RequirePermission annotation = handlerMethod.getMethodAnnotation(RequirePermission.class);
        if (annotation == null) {
            annotation = handlerMethod.getBeanType().getAnnotation(RequirePermission.class);
        }
        if (resourceDrivenProperties != null && resourceDrivenProperties.isEnabled() && snapshotHolder != null) {
            return preHandleResourceDriven(request, annotation);
        }
        return preHandleAnnotation(request, annotation);
    }

    /**
     * 注解路径：按注解权限码 + 权限码头判定（原有行为，保持逐行等价）
     *
     * @param request 当前请求
     * @param annotation 权限注解（可空）
     * @return 放行返回 {@code true}；否则抛出 401/403 业务异常
     */
    private boolean preHandleAnnotation(HttpServletRequest request, RequirePermission annotation) {
        if (annotation == null || !StringUtils.hasText(annotation.value())) {
            return true;
        }
        Set<String> codes = resolveCodes(request);
        if (codes.contains(SUPER_ADMIN) || codes.contains(annotation.value())) {
            return true;
        }
        throw new BizException(ErrorCode.FORBIDDEN);
    }

    /**
     * 资源驱动路径：本地快照匹配 + 治理状态判定 + 注解一致性校验
     *
     * @param request 当前请求
     * @param annotation 权限注解（可空）
     * @return 放行返回 {@code true}；否则抛出 401/403 业务异常
     */
    private boolean preHandleResourceDriven(HttpServletRequest request, RequirePermission annotation) {
        if (!snapshotHolder.isLoaded()) {
            log.debug("资源快照未加载成功，回落注解判权 path={}", request.getRequestURI());
            return preHandleAnnotation(request, annotation);
        }
        String method = request.getMethod();
        String path = resolvePath(request);
        Optional<ResourceRule> matchedOpt = snapshotHolder.match(method, path);
        if (matchedOpt.isEmpty()) {
            if (annotation != null) {
                log.warn("资源驱动判权 fail-closed：接口缺少资源行 method={}, path={}", method, path);
                record("missing");
                throw new BizException(ErrorCode.FORBIDDEN);
            }
            // 无注解且无资源的框架端点（/error、/actuator 等）保持放行，由安全过滤链与网关治理
            return true;
        }
        ResourceRule rule = matchedOpt.get();
        if (!consistent(annotation, rule, method, path)) {
            throw new BizException(ErrorCode.FORBIDDEN);
        }
        switch (rule.accessMode()) {
            case MODE_PERMISSION:
                return checkPermissionMode(rule, request);
            case MODE_AUTHENTICATED:
                if (annotation != null && !annotation.requireLogin()) {
                    record("allow");
                    return true;
                }
                if (!StringUtils.hasText(WebHeaders.userId(request))) {
                    throw new BizException(ErrorCode.UNAUTHORIZED);
                }
                record("allow");
                return true;
            case MODE_WHITELIST:
            case MODE_INTERNAL:
                record("allow");
                return true;
            case MODE_UNGOVERNED:
                log.warn("资源驱动判权 fail-closed：资源未治理 resourceKey={}, method={}, path={}",
                        rule.resourceKey(), method, path);
                record("ungoverned");
                throw new BizException(ErrorCode.FORBIDDEN);
            default:
                log.warn("资源驱动判权 fail-closed：未知治理状态 mode={}, resourceKey={}",
                        rule.accessMode(), rule.resourceKey());
                record("ungoverned");
                throw new BizException(ErrorCode.FORBIDDEN);
        }
    }

    /**
     * 校验快照绑定与注解是否一致（不一致记 WARN + 指标并 fail-closed）
     *
     * @param annotation 权限注解（可空）
     * @param rule 命中的资源规则
     * @param method HTTP 方法
     * @param path 请求路径
     * @return 一致返回 {@code true}
     */
    private boolean consistent(RequirePermission annotation, ResourceRule rule, String method, String path) {
        if (annotation == null) {
            return true;
        }
        if (StringUtils.hasText(annotation.value())) {
            boolean bound = MODE_PERMISSION.equals(rule.accessMode())
                    && rule.permCodes().contains(annotation.value());
            if (!bound) {
                log.warn("资源驱动判权 fail-closed：资源绑定与注解不一致 method={}, path={}, annotation={}, "
                        + "resourceKey={}, mode={}, codes={}", method, path, annotation.value(),
                        rule.resourceKey(), rule.accessMode(), rule.permCodes());
                record("mismatch");
                return false;
            }
            return true;
        }
        if (!MODE_AUTHENTICATED.equals(rule.accessMode())) {
            log.warn("资源驱动判权 fail-closed：空权限注解与资源治理状态不一致 method={}, path={}, "
                    + "resourceKey={}, mode={}", method, path, rule.resourceKey(), rule.accessMode());
            record("mismatch");
            return false;
        }
        return true;
    }

    /**
     * 按绑定权限码判定（任一命中即放行；无绑定码 fail-closed）
     *
     * @param rule 命中的资源规则
     * @param request 当前请求
     * @return 放行返回 {@code true}
     */
    private boolean checkPermissionMode(ResourceRule rule, HttpServletRequest request) {
        if (rule.permCodes().isEmpty()) {
            log.warn("资源驱动判权 fail-closed：PERMISSION 资源未绑定权限码 resourceKey={}", rule.resourceKey());
            record("mismatch");
            throw new BizException(ErrorCode.FORBIDDEN);
        }
        Set<String> codes = resolveCodes(request);
        if (codes.contains(SUPER_ADMIN)) {
            record("allow");
            return true;
        }
        for (String required : rule.permCodes()) {
            if (codes.contains(required)) {
                record("allow");
                return true;
            }
        }
        record("deny");
        throw new BizException(ErrorCode.FORBIDDEN);
    }

    /**
     * 解析权限码头集合：优先配置的头名，缺省回落用户角色头；均缺失返回空集合
     *
     * @param request 当前请求
     * @return 权限码/角色码集合
     */
    private Set<String> resolveCodes(HttpServletRequest request) {
        String codes = request.getHeader(properties.getCodesHeader());
        if (!StringUtils.hasText(codes)) {
            codes = request.getHeader(WebHeaders.USER_ROLES);
        }
        return WebHeaders.splitCodes(codes);
    }

    /**
     * 解析请求路径：去掉上下文路径（PathPattern 匹配应用内路径）
     *
     * @param request 当前请求
     * @return 应用内路径
     */
    private String resolvePath(HttpServletRequest request) {
        String uri = request.getRequestURI();
        if (uri == null) {
            return "";
        }
        String contextPath = request.getContextPath();
        if (StringUtils.hasText(contextPath) && uri.startsWith(contextPath)) {
            uri = uri.substring(contextPath.length());
        }
        return uri;
    }

    /**
     * 累加资源驱动判权结果指标（未注册 Micrometer 时为空操作）
     *
     * @param result 结果标签：allow / deny / missing / mismatch / ungoverned
     */
    private void record(String result) {
        if (meterRegistry != null) {
            meterRegistry.counter(METRIC_NAME, "result", result).increment();
        }
    }
}

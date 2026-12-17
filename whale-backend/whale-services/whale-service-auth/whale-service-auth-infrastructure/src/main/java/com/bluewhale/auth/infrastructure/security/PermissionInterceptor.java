package com.bluewhale.auth.infrastructure.security;

import com.bluewhale.auth.domain.model.AuthRoleCodes;
import com.bluewhale.auth.domain.repository.RoleRepository;
import com.bluewhale.auth.infrastructure.config.ResourceDrivenProperties;
import com.bluewhale.auth.infrastructure.config.SuperAdminProperties;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.auth.sdk.annotation.RequirePermission;
import io.micrometer.core.instrument.MeterRegistry;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;

import java.util.HashSet;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * {@link RequirePermission} 权限拦截器（兼容注解路径 + 资源驱动路径）。
 *
 * <p><b>兼容路径（默认，{@code whale.permission.resource-driven.enabled=false}）</b>校验顺序：</p>
 * <ol>
 *   <li>SecurityContext 中 authorities（角色 code）包含 super_admin → 直接放行（内置超管）</li>
 *   <li>authorities 直接包含权限 code → 放行（预留 token 携带权限点的场景）</li>
 *   <li>兜底走 DB：用户 → 角色 → 权限点（sys_user_role / sys_role_permission / sys_permission），
 *       结果经 {@link PermissionCache} 缓存（Cache-Aside）</li>
 *   <li>均不满足 → 抛 BizException(ErrorCode.FORBIDDEN)，由 GlobalExceptionHandler 返回 403 Result JSON</li>
 * </ol>
 *
 * <p><b>资源驱动路径（P4 灰度，auth 自证 B0）</b>：按「HTTP 方法 + 请求路径」匹配本地快照
 * （{@link ResourceSnapshotHolder}，由 {@code sys_resource} 编译的 {@code PathPattern}），
 * 按资源治理状态判定：</p>
 * <ul>
 *   <li>{@code PERMISSION}：要求登录且拥有绑定权限码之一（super_admin 旁路/authorities/DB 缓存同兼容路径）；</li>
 *   <li>{@code AUTHENTICATED}：仅要求登录主体（对应空 {@code @RequirePermission} / 登录即可的接口）；</li>
 *   <li>{@code WHITELIST}/{@code INTERNAL}：放行（白名单由网关、内网由令牌过滤器治理）；</li>
 *   <li>{@code UNGOVERNED}：fail-closed 403；</li>
 *   <li>带非空 {@code @RequirePermission} 的接口缺资源行、或资源绑定权限码与注解不一致 → fail-closed 403，
 *       记 WARN 与指标 {@code whale.permission.resource{result=missing|mismatch|ungoverned|deny|allow}}。</li>
 * </ul>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class PermissionInterceptor implements HandlerInterceptor {

    /** 内置超级管理员角色 code，拥有全部权限 */
    public static final String SUPER_ADMIN = AuthRoleCodes.SUPER_ADMIN;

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

    private final PermissionCache permissionCache;
    private final RoleRepository roleRepository;
    private final SuperAdminProperties superAdminProperties;
    private final ResourceDrivenProperties resourceDrivenProperties;
    private final ResourceSnapshotHolder resourceSnapshotHolder;

    /** 指标注册表（可选，未引入 Micrometer 时为 null） */
    private MeterRegistry meterRegistry;

    /**
     * 可选注入指标注册表
     *
     * @param meterRegistry 指标注册表
     */
    @Autowired(required = false)
    public void setMeterRegistry(MeterRegistry meterRegistry) {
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
        if (resourceDrivenProperties.isEnabled()) {
            return preHandleResourceDriven(request, annotation);
        }
        return preHandleAnnotation(annotation);
    }

    /**
     * 兼容路径：按注解权限码 + 权限码头/DB 判定（原有行为，保持逐行等价）
     *
     * @param annotation 权限注解（可空）
     * @return 放行返回 {@code true}；否则抛出 401/403 业务异常
     */
    private boolean preHandleAnnotation(RequirePermission annotation) {
        if (annotation == null) {
            return true;
        }
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (annotation.requireLogin()
                && (authentication == null || !authentication.isAuthenticated()
                || !(authentication.getPrincipal() instanceof LoginUser))) {
            throw new BizException(ErrorCode.UNAUTHORIZED);
        }
        String required = annotation.value();
        if (!StringUtils.hasText(required)) {
            return true;
        }
        // 权限码判定要求登录主体：requireLogin=false + 匿名访问时 authentication 可能为 null
        // （无认证上下文）或 AnonymousAuthenticationToken，直接按未认证处理，避免 NPE / 匿名绕过
        if (authentication == null || !(authentication.getPrincipal() instanceof LoginUser)) {
            throw new BizException(ErrorCode.UNAUTHORIZED);
        }
        Set<String> authorities = authorities(authentication);
        // 超管退役开关关闭时不再走全量放行分支（纵深防御，登录链路已按停用拒绝）
        if (isSuperAdminBypass(authorities) || authorities.contains(required)) {
            return true;
        }
        if (authentication.getPrincipal() instanceof LoginUser loginUser
                && permissionCache.getPermissionCodes(loginUser.getUserId(),
                () -> roleRepository.listPermissionCodesByUserId(loginUser.getUserId())).contains(required)) {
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
        String method = request.getMethod();
        String path = resolvePath(request);
        Optional<ResourceRule> matchedOpt = resourceSnapshotHolder.match(method, path);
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
                return checkPermissionMode(rule);
            case MODE_AUTHENTICATED:
                if (annotation != null && !annotation.requireLogin()) {
                    record("allow");
                    return true;
                }
                requireLoginUser();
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
     * @return 放行返回 {@code true}
     */
    private boolean checkPermissionMode(ResourceRule rule) {
        if (rule.permCodes().isEmpty()) {
            log.warn("资源驱动判权 fail-closed：PERMISSION 资源未绑定权限码 resourceKey={}", rule.resourceKey());
            record("mismatch");
            throw new BizException(ErrorCode.FORBIDDEN);
        }
        LoginUser loginUser = requireLoginUser();
        Set<String> authorities = authorities(SecurityContextHolder.getContext().getAuthentication());
        if (isSuperAdminBypass(authorities)) {
            record("allow");
            return true;
        }
        Set<String> required = new HashSet<>(rule.permCodes());
        for (String code : required) {
            if (authorities.contains(code)) {
                record("allow");
                return true;
            }
        }
        boolean granted = permissionCache.getPermissionCodes(loginUser.getUserId(),
                        () -> roleRepository.listPermissionCodesByUserId(loginUser.getUserId()))
                .stream().anyMatch(required::contains);
        if (granted) {
            record("allow");
            return true;
        }
        record("deny");
        throw new BizException(ErrorCode.FORBIDDEN);
    }

    /**
     * 要求当前请求具备已登录主体
     *
     * @return 登录用户
     */
    private LoginUser requireLoginUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()
                || !(authentication.getPrincipal() instanceof LoginUser loginUser)) {
            throw new BizException(ErrorCode.UNAUTHORIZED);
        }
        return loginUser;
    }

    /**
     * 提取当前主体的权限/角色集合
     *
     * @param authentication 认证上下文
     * @return 权限码/角色码集合
     */
    private Set<String> authorities(Authentication authentication) {
        if (authentication == null) {
            return Set.of();
        }
        return authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .collect(Collectors.toSet());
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
        MeterRegistry registry = meterRegistry;
        if (registry != null) {
            registry.counter(METRIC_NAME, "result", result).increment();
        }
    }

    /**
     * 判断是否命中内置超管全量放行。
     *
     * @param authorities 当前主体的角色/权限集合
     * @return 超管开关开启且集合含 {@code super_admin} 时返回 {@code true}
     */
    private boolean isSuperAdminBypass(Set<String> authorities) {
        return superAdminProperties.isEnabled() && authorities.contains(SUPER_ADMIN);
    }
}

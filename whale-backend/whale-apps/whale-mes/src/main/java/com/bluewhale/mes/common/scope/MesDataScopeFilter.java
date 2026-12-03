package com.bluewhale.mes.common.scope;

import com.bluewhale.common.web.WebHeaders;
import com.bluewhale.mes.config.MesDataScopeProperties;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Set;

/**
 * 数据范围解析过滤器：把 auth 解析出的部门范围展开成车间/产线/工作中心/班组并挂到请求属性。
 *
 * <p>放在过滤器而不是应用服务里，是为了让全部存量服务零改动地拿到范围；
 * 同时保证同一请求内只解析一次（{@code OncePerRequestFilter}），
 * 不会因为一个接口调用多个应用服务而重复远程调用。</p>
 *
 * <p>三个判断：</p>
 * <ul>
 *   <li>无 {@code X-User-Id}（内部调用、健康检查）：不挂范围，业务不过滤。这些入口没有登录人，
 *       可见性由网关内网拦截与功能权限保证；</li>
 *   <li>角色命中 {@code tenant_admin} / {@code mes_manager}：直接全量，不依赖 auth 可用性；</li>
 *   <li>其余：按 auth 返回的部门展开；解析失败降级为空车间集合（失败关闭，不放大）。</li>
 * </ul>
 *
 * @author BlueWhale
 */
public class MesDataScopeFilter extends OncePerRequestFilter {

    /** 可查看全量 MES 数据的角色（平台管理员 / MES 管理员） */
    private static final Set<String> ALL_SCOPE_ROLES = Set.of("tenant_admin", "mes_manager");

    /** 数据范围解析端口 */
    private final DataScopeResolver resolver;

    /** 组织展开端口 */
    private final MesOrgScopeProvider orgScopeProvider;

    /** 解析配置 */
    private final MesDataScopeProperties properties;

    /**
     * 构造过滤器。
     *
     * @param resolver 数据范围解析端口
     * @param orgScopeProvider 组织展开端口
     * @param properties 解析配置
     */
    public MesDataScopeFilter(DataScopeResolver resolver, MesOrgScopeProvider orgScopeProvider,
                              MesDataScopeProperties properties) {
        this.resolver = resolver;
        this.orgScopeProvider = orgScopeProvider;
        this.properties = properties;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        Long userId = parseId(WebHeaders.userId(request));
        if (properties.isEnabled() && userId != null) {
            MesDataScope scope = hasAllScopeRole(request)
                    ? MesDataScope.all(userId)
                    : resolver.resolve(userId).orElseGet(() -> MesDataScope.self(userId));
            request.setAttribute(MesScopeHolder.ATTRIBUTE, orgScopeProvider.resolve(scope));
        }
        chain.doFilter(request, response);
    }

    /**
     * 角色头是否命中全量角色。
     *
     * @param request 当前请求
     * @return 命中返回 true
     */
    private boolean hasAllScopeRole(HttpServletRequest request) {
        Set<String> roles = WebHeaders.splitCodes(WebHeaders.header(request, WebHeaders.USER_ROLES));
        for (String role : roles) {
            if (ALL_SCOPE_ROLES.contains(role)) {
                return true;
            }
        }
        return false;
    }

    /**
     * 解析长整型用户 ID。
     *
     * @param value 请求头文本
     * @return 合法正数 ID；非法返回 null
     */
    private Long parseId(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            long parsed = Long.parseLong(value.trim());
            return parsed > 0 ? parsed : null;
        } catch (NumberFormatException exception) {
            return null;
        }
    }
}

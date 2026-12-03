package com.bluewhale.crm.interfaces.support;

import com.bluewhale.common.web.WebHeaders;
import com.bluewhale.crm.common.CrmDataScope;
import com.bluewhale.crm.common.DataScopeResolver;
import com.bluewhale.crm.config.CrmDataScopeProperties;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * 数据范围解析过滤器：把 auth 解析出的 {@link CrmDataScope} 挂到请求属性上。
 *
 * <p>放在过滤器而不是应用服务里，是为了让 {@link CrmActorContext} 一处装配、174 个控制器
 * 无需改动；同时保证同一请求内解析一次（{@code OncePerRequestFilter}），
 * 不会因为一个接口调用多个应用服务而重复远程调用。</p>
 *
 * <p>解析失败降级为本人范围：请求照常放行，但可见数据收窄到本人，属失败关闭。</p>
 *
 * @author BlueWhale
 */
public class CrmDataScopeFilter extends OncePerRequestFilter {

    /** 请求属性名（与 {@link CrmActorContext} 约定一致） */
    static final String ATTRIBUTE = CrmDataScopeFilter.class.getName() + ".scope";

    /** 数据范围解析端口 */
    private final DataScopeResolver resolver;

    /** 解析配置 */
    private final CrmDataScopeProperties properties;

    /**
     * 构造过滤器。
     *
     * @param resolver 数据范围解析端口
     * @param properties 解析配置
     */
    public CrmDataScopeFilter(DataScopeResolver resolver, CrmDataScopeProperties properties) {
        this.resolver = resolver;
        this.properties = properties;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        Long userId = parseId(WebHeaders.userId(request));
        if (properties.isEnabled() && userId != null) {
            CrmDataScope scope = resolver.resolve(userId)
                    .orElseGet(() -> CrmDataScope.self(userId));
            request.setAttribute(ATTRIBUTE, scope);
        }
        chain.doFilter(request, response);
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

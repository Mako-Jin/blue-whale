package com.bluewhale.pdm.document.support;

import com.bluewhale.common.web.WebHeaders;
import com.bluewhale.pdm.document.client.PdmDeptScopeClient;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * 图文档部门范围过滤器
 *
 * <p>只对图文档、目录与 ACL 接口生效：从网关注入的 {@code X-User-Id} 解析用户，
 * 再调用 auth 内网数据范围接口，把可见部门写入请求属性供 {@link PdmDocViewer} 使用。
 * 每个请求最多解析一次；auth 不可用时降级为空集合，DEPT 规则不命中（fail-closed）。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class PdmDeptScopeFilter extends OncePerRequestFilter {

    /** 需要部门范围的路径前缀 */
    private static final String[] SCOPED_PREFIXES = {
            "/pdm/v1/document", "/pdm/v1/folder", "/pdm/v1/acl"};

    private final PdmDeptScopeClient deptScopeClient;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        for (String prefix : SCOPED_PREFIXES) {
            if (path.startsWith(prefix)) {
                return false;
            }
        }
        return true;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        if (request.getAttribute(PdmDocRequestContext.DEPT_IDS_ATTRIBUTE) == null) {
            Long userId = parseUserId(WebHeaders.userId(request));
            if (userId != null) {
                request.setAttribute(PdmDocRequestContext.DEPT_IDS_ATTRIBUTE,
                        deptScopeClient.deptIds(userId));
            }
        }
        filterChain.doFilter(request, response);
    }

    /**
     * 解析网关注入的用户 ID
     *
     * @param raw 原始头值
     * @return 用户 ID；缺失或格式非法时返回 {@code null}
     */
    private Long parseUserId(String raw) {
        if (!StringUtils.hasText(raw)) {
            return null;
        }
        try {
            return Long.valueOf(raw.trim());
        } catch (NumberFormatException ex) {
            return null;
        }
    }
}

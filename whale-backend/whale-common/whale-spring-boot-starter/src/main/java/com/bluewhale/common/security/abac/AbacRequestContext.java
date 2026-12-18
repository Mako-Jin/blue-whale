package com.bluewhale.common.security.abac;

import com.bluewhale.common.web.WebHeaders;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * 数据策略判权请求上下文（ABAC-M1 / M2）：从当前 HTTP 请求的网关注入身份头解析主体。
 *
 * <p>对象级切面（{@link DataResourceAspect}）与字段级序列化脱敏（{@link AbacFieldSerializerModifier}）
 * 共用同一套主体解析口径，保证同一请求内对象级与字段级判定看到相同的用户 / 角色 / 部门。</p>
 *
 * @author BlueWhale
 */
final class AbacRequestContext {

    /** 部门 ID 请求头（可选，网关未注入时 DEPT 主体不命中） */
    static final String USER_DEPT_ID = "X-User-Dept-Id";

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private AbacRequestContext() {
    }

    /**
     * 由当前 HTTP 请求头构建主体上下文
     *
     * @return 主体上下文；非 Servlet 请求上下文返回 {@code null}
     */
    static AbacUserContext currentUser() {
        RequestAttributes attributes = RequestContextHolder.getRequestAttributes();
        if (!(attributes instanceof ServletRequestAttributes servletAttributes)) {
            return null;
        }
        HttpServletRequest request = servletAttributes.getRequest();
        return new AbacUserContext(
                WebHeaders.userId(request),
                WebHeaders.splitCodes(request.getHeader(WebHeaders.USER_ROLES)),
                WebHeaders.header(request, USER_DEPT_ID),
                WebHeaders.tenantId(request));
    }

    /**
     * 归一化资源键：简写 {@code crm:customer} 自动补 {@code data:} 前缀
     *
     * @param key 原始资源键
     * @return 归一化后的资源键
     */
    static String normalizeKey(String key) {
        String trimmed = key == null ? "" : key.trim();
        if (trimmed.isEmpty()) {
            return trimmed;
        }
        return trimmed.startsWith("data:") ? trimmed : "data:" + trimmed;
    }
}

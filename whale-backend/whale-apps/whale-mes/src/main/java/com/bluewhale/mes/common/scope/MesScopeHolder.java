package com.bluewhale.mes.common.scope;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * 当前请求的组织范围持有器。
 *
 * <p>由 {@code MesDataScopeFilter} 在入口写入请求属性，业务服务只读不写。
 * 采用请求属性而不是注入 {@code @RequestScope} Bean：MES 的存量服务全部是
 * {@code @RequiredArgsConstructor} 构造注入，新增一个请求作用域依赖会连带改动
 * 上百个单测的构造参数；请求属性对单测零影响（无请求上下文即为「不做范围过滤」）</p>
 *
 * <p>取不到范围（内部调用、定时任务、健康检查、单测）时返回 {@code null}，
 * 调用方按「不过滤」处理——这些入口没有登录人，可见性由网关的内网拦截与功能权限保证。</p>
 *
 * @author BlueWhale
 */
public final class MesScopeHolder {

    /** 请求属性名；与过滤器约定一致 */
    public static final String ATTRIBUTE = MesScopeHolder.class.getName() + ".org";

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private MesScopeHolder() {
    }

    /**
     * 取当前请求的组织范围。
     *
     * @return 组织范围；无请求上下文或未经过滤器时为 null
     */
    public static MesVisibleOrg current() {
        RequestAttributes attributes = RequestContextHolder.getRequestAttributes();
        if (attributes instanceof ServletRequestAttributes servletAttributes) {
            HttpServletRequest request = servletAttributes.getRequest();
            Object value = request.getAttribute(ATTRIBUTE);
            if (value instanceof MesVisibleOrg org) {
                return org;
            }
        }
        return null;
    }
}

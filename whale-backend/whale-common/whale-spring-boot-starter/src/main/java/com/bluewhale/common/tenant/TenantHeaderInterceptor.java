package com.bluewhale.common.tenant;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpRequest;
import org.springframework.http.client.ClientHttpRequestExecution;
import org.springframework.http.client.ClientHttpRequestInterceptor;
import org.springframework.http.client.ClientHttpResponse;

import java.io.IOException;

/**
 * 出站内网调用的租户头拦截器。
 *
 * <p>auth 的通讯录等按租户隔离的内网端点，缺 {@code X-Tenant-Id} 时**整个请求失败**
 * （回「缺少租户上下文，请通过网关访问」），不是查不到。而服务间直连不经过网关，
 * 没人替调用方补这个头；{@link TenantContext} 是普通 ThreadLocal，异步线程里也没有值。</p>
 *
 * <p>挂到 {@link com.bluewhale.common.internaltoken.InternalTokenSupport#builder()} 之后，
 * 所有走内网令牌通道的出站请求都会自动带上当前线程的租户：</p>
 * <ul>
 *   <li>当前线程有租户 → 附加 {@code X-Tenant-Id}；</li>
 *   <li>调用方已显式设置 → 不覆盖（保留调用方语义）；</li>
 *   <li>当前线程无租户 → 不附加（对端该回 400 就回 400，不伪造租户）。</li>
 * </ul>
 *
 * <p>2026-11-29 实跑发现：oa 的 4 个通讯录网关都没带这个头，且通知线程池没挂
 * {@link TenantContextTaskDecorator}，于是待办/抄送/催办通知的「账号 → 用户ID」解析
 * 全部失败，通知静默跳过、接口恒 200。</p>
 *
 * @author BlueWhale
 */
public class TenantHeaderInterceptor implements ClientHttpRequestInterceptor {

    /** 租户请求头名称（与网关、审计切面一致） */
    public static final String TENANT_ID_HEADER = "X-Tenant-Id";

    /**
     * 为出站请求附加租户头（当前线程有租户且调用方未显式设置时）
     *
     * @param request   当前请求
     * @param body      请求体
     * @param execution 执行链
     * @return 下游响应
     * @throws IOException 请求执行异常
     */
    @Override
    public ClientHttpResponse intercept(HttpRequest request, byte[] body,
                                        ClientHttpRequestExecution execution) throws IOException {
        Long tenantId = TenantContext.get();
        if (tenantId != null && tenantId > 0) {
            HttpHeaders headers = request.getHeaders();
            if (headers.getFirst(TENANT_ID_HEADER) == null) {
                headers.set(TENANT_ID_HEADER, String.valueOf(tenantId));
            }
        }
        return execution.execute(request, body);
    }
}

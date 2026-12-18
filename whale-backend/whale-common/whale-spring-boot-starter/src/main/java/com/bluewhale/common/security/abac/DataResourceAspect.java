package com.bluewhale.common.security.abac;

import com.bluewhale.auth.sdk.annotation.DataResource;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.web.WebHeaders;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.reflect.MethodSignature;
import org.springframework.aop.support.AopUtils;
import org.springframework.util.StringUtils;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.lang.reflect.Method;
import java.util.Locale;

/**
 * 数据资源对象级判权切面（ABAC-M1 / PEP）。
 *
 * <p>拦截标注了 {@link DataResource} 的服务方法：读取注解的资源键与动作（默认 READ），按当前 HTTP
 * 请求的网关注入身份头（用户 / 角色 / 部门）构建主体上下文，调用 {@link AbacDecider} 做对象级判定；
 * 拒绝抛 {@link BizException}({@link ErrorCode#FORBIDDEN})（由全局异常处理器返回 403）。</p>
 *
 * <p>非 HTTP 请求上下文（定时任务、内部调用）直接放行并记 DEBUG：这类调用没有登录主体，
 * 强制拒绝会打断后台流程；HTTP 入口仍由网关登录态与接口权限拦截器保护。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Aspect
public class DataResourceAspect {

    /** 部门 ID 请求头（可选，网关未注入时 DEPT 主体不命中） */
    static final String USER_DEPT_ID = "X-User-Dept-Id";

    private final AbacDecider decider;

    /**
     * 构造对象级判权切面
     *
     * @param decider 数据策略判定器
     */
    public DataResourceAspect(AbacDecider decider) {
        this.decider = decider;
    }

    /**
     * 环绕拦截 {@link DataResource} 标注的服务方法，先判权再执行
     *
     * @param joinPoint 切点
     * @return 方法返回值
     * @throws Throwable 原方法异常或 403 业务异常
     */
    @Around("@annotation(com.bluewhale.auth.sdk.annotation.DataResource)")
    public Object around(ProceedingJoinPoint joinPoint) throws Throwable {
        AbacUserContext user = currentUser();
        if (user == null) {
            log.debug("ABAC 对象级判权跳过（非 HTTP 请求上下文）: {}", joinPoint.getSignature());
            return joinPoint.proceed();
        }
        DataResource annotation = resolveAnnotation(joinPoint);
        if (annotation == null) {
            return joinPoint.proceed();
        }
        String resourceKey = normalizeKey(annotation.key());
        String action = StringUtils.hasText(annotation.action())
                ? annotation.action().trim().toUpperCase(Locale.ROOT) : DataResource.READ;
        AbacDecider.Decision decision = decider.decide(resourceKey, action, user);
        if (!decision.allowed()) {
            log.warn("ABAC 对象级判权拒绝: key={}, action={}, userId={}, reason={}, policy={}",
                    resourceKey, action, user.userId(), decision.reason(), decision.policyCode());
            throw new BizException(ErrorCode.FORBIDDEN);
        }
        return joinPoint.proceed();
    }

    /**
     * 解析方法上的 {@link DataResource} 注解（兼容 JDK 代理与 CGLIB 代理）
     *
     * @param joinPoint 切点
     * @return 注解；缺失返回 {@code null}
     */
    private DataResource resolveAnnotation(ProceedingJoinPoint joinPoint) {
        if (!(joinPoint.getSignature() instanceof MethodSignature signature)) {
            return null;
        }
        Method method = signature.getMethod();
        DataResource annotation = method.getAnnotation(DataResource.class);
        if (annotation != null) {
            return annotation;
        }
        Object target = joinPoint.getTarget();
        if (target == null) {
            return null;
        }
        Method specific = AopUtils.getMostSpecificMethod(method, AopUtils.getTargetClass(target));
        return specific == null ? null : specific.getAnnotation(DataResource.class);
    }

    /**
     * 由当前 HTTP 请求头构建主体上下文
     *
     * @return 主体上下文；非 Servlet 请求上下文返回 {@code null}
     */
    private AbacUserContext currentUser() {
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
    private static String normalizeKey(String key) {
        String trimmed = key == null ? "" : key.trim();
        if (trimmed.isEmpty()) {
            return trimmed;
        }
        return trimmed.startsWith("data:") ? trimmed : "data:" + trimmed;
    }
}

package com.bluewhale.common.i18n;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.servlet.LocaleResolver;

import java.util.Locale;

/**
 * 平台统一语言解析器（Spring MVC {@link LocaleResolver}）。
 *
 * <p>{@link LocaleContextFilter} 只在过滤器链上写入 {@link org.springframework.context.i18n.LocaleContextHolder}；
 * 进入 {@code DispatcherServlet} 后，框架会用 MVC 的 {@code LocaleResolver} 重新计算并<b>覆盖</b>该值。
 * 平台此前未注册任何 {@code LocaleResolver}，框架退化为 {@code request.getLocale()}，即 Servlet 容器默认
 * 语言（容器里通常是 {@code en_US}），于是出现两个真故障：</p>
 *
 * <ul>
 *   <li>网关注入的 {@code X-Lang} 在控制器/异常处理器里完全失效，只有 {@code Accept-Language} 生效；</li>
 *   <li>请求不带语言头时返回<b>英文</b>文案，与 {@code LocaleSupport.DEFAULT_LANGUAGE}（简体中文）口径相悖。</li>
 * </ul>
 *
 * <p>本解析器把 MVC 侧的语言来源拉回与过滤器同一个口径（{@code X-Lang} → {@code Accept-Language} → 简体中文），
 * 由 {@code WebAutoConfiguration} 注册为 {@code LocaleResolver} bean；业务无需感知。</p>
 *
 * @author BlueWhale
 */
public class WhaleLocaleResolver implements LocaleResolver {

    /**
     * 解析请求语言。
     *
     * <p>直接复用 {@link LocaleContextFilter#resolveLocale(HttpServletRequest)}，保证过滤器与 MVC 两处口径唯一，
     * 不在本类重复实现协商逻辑（重复实现过就会漂移，这正是本类要修的问题）。</p>
     *
     * @param request 当前请求
     * @return 归一化后的语言（简体中文或美式英语）
     */
    @Override
    public Locale resolveLocale(HttpServletRequest request) {
        return LocaleContextFilter.resolveLocale(request);
    }

    /**
     * 会话级语言切换占位实现。
     *
     * <p>平台语言来源是「网关注入的 {@code X-Lang} + 用户 {@code ui.locale} 偏好」两条，
     * 不存在按 session 覆盖语言的语义；这里保持无操作而非抛异常，避免第三方拦截器
     * （如 {@code LocaleChangeInterceptor}）误调用时把正常请求打成 500。</p>
     *
     * @param request  当前请求
     * @param response 当前响应
     * @param locale   期望语言（忽略）
     */
    @Override
    public void setLocale(HttpServletRequest request, HttpServletResponse response, Locale locale) {
        // 语言由 X-Lang / Accept-Language 决定，无需写入会话
    }
}

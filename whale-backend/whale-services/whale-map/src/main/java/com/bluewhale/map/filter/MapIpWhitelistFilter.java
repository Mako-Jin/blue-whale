package com.bluewhale.map.filter;

import com.bluewhale.common.core.result.Result;
import com.bluewhale.map.service.MapAccessSettingsService;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * 地图服务入站 IP 白名单过滤器。
 *
 * <p><b>只管 {@code /map/**}</b>：这是一个业务服务，白名单约束的是「谁能调地图接口」，
 * 不该顺手把 Actuator 探活也挡掉——探活被挡会直接触发编排层重启。</p>
 *
 * <p><b>管理端点豁免</b>：供应商配置、白名单配置与供应商健康检查必须永远可达，
 * 否则管理员一旦填错名单就把自己锁在门外，只能改库恢复。</p>
 *
 * <p>取客户端 IP 的口径：{@code X-Forwarded-For} 第一个有效值 → {@code X-Real-IP}
 * → {@code remoteAddr}。网关会重写这些头，服务本身不再做信任判定。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class MapIpWhitelistFilter extends OncePerRequestFilter {

    /** 请求路径前缀 */
    private static final String MAP_PREFIX = "/map/";

    /** 不参与白名单的路径前缀（探活、概览与管理端点） */
    private static final List<String> EXEMPT_PREFIXES = List.of(
            "/actuator", "/map/overview", "/map/v1/provider", "/map/v1/access/settings");

    /** 未命中白名单时的提示 */
    private static final String DENIED_MESSAGE = "调用方 IP 不在地图服务白名单内";

    /** JSON 序列化器 */
    private static final ObjectMapper MAPPER = new ObjectMapper();

    /** 白名单服务 */
    private final MapAccessSettingsService accessSettingsService;

    /**
     * {@inheritDoc}
     */
    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String uri = request.getRequestURI();
        if (uri == null || !uri.startsWith(MAP_PREFIX)) {
            return true;
        }
        for (String prefix : EXEMPT_PREFIXES) {
            if (uri.startsWith(prefix)) {
                return true;
            }
        }
        return false;
    }

    /**
     * {@inheritDoc}
     */
    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String clientIp = resolveClientIp(request);
        if (accessSettingsService.allowed(clientIp)) {
            filterChain.doFilter(request, response);
            return;
        }
        // 拒绝必须留痕：白名单是收紧手段，被拒的请求要么是调用方配置错了、要么是在试探，
        // 两种情况都需要有日志可查；放行不记（量大且无信息量）。
        log.warn("拒绝地图接口调用：clientIp={}，method={}，uri={}", clientIp, request.getMethod(),
                request.getRequestURI());
        response.setStatus(HttpStatus.FORBIDDEN.value());
        response.setCharacterEncoding("UTF-8");
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.getWriter().write(MAPPER.writeValueAsString(
                Result.fail(HttpStatus.FORBIDDEN.value(), DENIED_MESSAGE)));
    }

    /**
     * 解析客户端 IP
     *
     * @param request 当前请求
     * @return 客户端 IP
     */
    private static String resolveClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (StringUtils.hasText(forwarded)) {
            String first = forwarded.split(",")[0].trim();
            if (StringUtils.hasText(first) && !"unknown".equalsIgnoreCase(first)) {
                return first;
            }
        }
        String realIp = request.getHeader("X-Real-IP");
        if (StringUtils.hasText(realIp) && !"unknown".equalsIgnoreCase(realIp)) {
            return realIp.trim();
        }
        return request.getRemoteAddr();
    }
}

package com.bluewhale.bi.interfaces.controller;

import com.bluewhale.bi.application.command.EmbedAccessCommand;
import com.bluewhale.bi.application.service.BiOpenService;
import com.bluewhale.bi.application.view.ChartDataView;
import com.bluewhale.bi.application.view.DashboardDataView;
import com.bluewhale.bi.application.view.OpenDashboardSpecView;
import com.bluewhale.common.core.result.Result;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * BI 嵌入与开放 API 入口。
 *
 * <p><b>无登录态</b>：网关对 {@code /bi/open/**} 放行 JWT，鉴权在应用内完成——
 * 开放 API 走 AppKey + HMAC，嵌入页走票据或匿名签名。任何一路失败都返回
 * 业务错误码，不走权限码头。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping("/bi/open")
@RequiredArgsConstructor
public class BiOpenController {

    /** AppKey 头 */
    private static final String HEADER_APP_KEY = "X-Bi-AppKey";

    /** 时间戳头 */
    private static final String HEADER_TIMESTAMP = "X-Bi-Timestamp";

    /** nonce 头 */
    private static final String HEADER_NONCE = "X-Bi-Nonce";

    /** 签名头 */
    private static final String HEADER_SIGN = "X-Bi-Sign";

    /** 代理转发 IP 头 */
    private static final String HEADER_FORWARDED_FOR = "X-Forwarded-For";

    /** Nginx 子请求携带的原始嵌入页 URI */
    private static final String HEADER_ORIGINAL_URI = "X-Bi-Original-Uri";

    /** 下发给 Nginx 的 frame-ancestors 响应头 */
    private static final String HEADER_FRAME_ANCESTORS = "X-Bi-Frame-Ancestors";

    /** 从嵌入页路径中提取分享编码 */
    private static final Pattern EMBED_PATH = Pattern.compile("^/bi/embed/([^/?#]+)");

    private final BiOpenService openService;

    /**
     * 开放 API 取数。
     *
     * @param body 原始 JSON（签名为 body 的 SHA-256，必须与解析文本一致）
     * @param request 请求（读取签名头）
     * @return 图表数据
     */
    @PostMapping("/v1/query")
    public Result<ChartDataView> query(@RequestBody(required = false) String body,
                                       HttpServletRequest request) {
        return Result.ok(openService.querySigned(request.getHeader(HEADER_APP_KEY),
                request.getHeader(HEADER_TIMESTAMP), request.getHeader(HEADER_NONCE), body,
                request.getHeader(HEADER_SIGN)));
    }

    /**
     * 已发布大屏 spec（不含数据集 SQL）。
     *
     * @param code 大屏编码
     * @param versionNo 版本号（可空）
     * @param request 请求（读取签名头）
     * @return spec
     */
    @GetMapping("/v1/dashboard/{code}/spec")
    public Result<OpenDashboardSpecView> dashboardSpec(@PathVariable String code,
                                                       @RequestParam(required = false) Integer versionNo,
                                                       HttpServletRequest request) {
        return Result.ok(openService.dashboardSpecSigned(request.getHeader(HEADER_APP_KEY),
                request.getHeader(HEADER_TIMESTAMP), request.getHeader(HEADER_NONCE),
                request.getHeader(HEADER_SIGN), code, versionNo));
    }

    /**
     * 嵌入页取数（票据或匿名签名）。
     *
     * @param code 分享编码
     * @param command 访问凭证
     * @param request 请求（来源与审计信息）
     * @return 大屏组件数据
     */
    @PostMapping("/v1/embed/{code}/data")
    public Result<DashboardDataView> embedData(@PathVariable String code,
                                               @Valid @RequestBody EmbedAccessCommand command,
                                               HttpServletRequest request) {
        return Result.ok(openService.embedData(code, command, clientIp(request),
                request.getHeader("User-Agent"), requestOrigin(request)));
    }

    /**
     * 计算嵌入页 {@code frame-ancestors} 策略（供 Nginx auth_request 子请求调用）。
     *
     * <p>Nginx 静态配置拿不到每个分享的域名白名单，由本端点按分享编码实时计算并
     * 通过响应头下发；分享编码优先取查询参数 {@code code}，否则从原始页面 URI
     * （{@code X-Bi-Original-Uri}）解析。</p>
     *
     * @param code 分享编码（可空）
     * @param request 请求（读取原始页面 URI）
     * @param response 响应（写入策略响应头）
     * @return frame-ancestors 取值
     */
    @GetMapping("/v1/embed/frame-ancestors")
    public Result<String> embedFrameAncestors(@RequestParam(required = false) String code,
                                              HttpServletRequest request,
                                              HttpServletResponse response) {
        String shareCode = StringUtils.hasText(code)
                ? code : shareCodeFromPath(request.getHeader(HEADER_ORIGINAL_URI));
        String policy = openService.embedFrameAncestors(shareCode);
        response.setHeader(HEADER_FRAME_ANCESTORS, policy);
        response.setHeader("Cache-Control", "no-store");
        return Result.ok(policy);
    }

    /**
     * 从原始嵌入页 URI 中提取分享编码。
     *
     * @param originalUri 原始 URI
     * @return 分享编码；未命中返回 {@code null}
     */
    private String shareCodeFromPath(String originalUri) {
        if (!StringUtils.hasText(originalUri)) {
            return null;
        }
        Matcher matcher = EMBED_PATH.matcher(originalUri.trim());
        return matcher.find() ? matcher.group(1) : null;
    }

    /**
     * 解析调用方 IP（优先取代理链第一个地址）。
     *
     * @param request 请求
     * @return IP
     */
    private String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader(HEADER_FORWARDED_FOR);
        if (StringUtils.hasText(forwarded)) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }

    /**
     * 解析宿主来源：Origin 优先，其次 Referer。
     *
     * @param request 请求
     * @return 来源；均缺失返回 {@code null}
     */
    private String requestOrigin(HttpServletRequest request) {
        String origin = request.getHeader("Origin");
        return StringUtils.hasText(origin) ? origin : request.getHeader("Referer");
    }
}

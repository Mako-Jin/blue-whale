package com.bluewhale.im.controller;

import com.bluewhale.common.core.result.Result;
import com.bluewhale.im.dto.InternalNotifyRequest;
import com.bluewhale.im.service.ImNotifyService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 站内通知内网接口。
 *
 * <p>服务内路径前缀 {@code /im/v1/internal}，供其他微服务（如 whale-pm、whale-service-message）
 * 投递系统提醒；网关 {@code internal-deny} 的版本化通配规则对该路径统一返回 403，
 * 外部不可达，故不加权限码注解。</p>
 *
 * <p>路径版本化与 {@code /pay/v1/internal}、{@code /form/v1/internal} 等同口径
 * （路径第 2 段为版本号 v1），便于后续不破坏调用方的前提下演进请求体。</p>
 *
 * <p><b>纵深防御已由公共组件提供</b>：{@code whale-spring-boot-starter} 自动注册的
 * {@code InternalTokenFilter} 默认保护 {@code /**&#47;internal/**}，本路径必须携带
 * {@code X-Internal-Token}（共享令牌或 {@code <服务ID>.<密钥>}）才放行——绕过网关直连
 * 业务端口同样被拦。本条只作为阅读提示，不需要在此再写一遍校验。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/im/v{version}/internal", version = "1")
@RequiredArgsConstructor
public class ImInternalController {

    private final ImNotifyService notifyService;

    /**
     * 向多个接收人的机器人会话投递通知。
     *
     * @param request 通知请求
     * @return 成功投递人数
     */
    @PostMapping("/notify")
    public Result<Integer> notify(@Valid @RequestBody InternalNotifyRequest request) {
        return Result.ok(notifyService.notify(request));
    }
}

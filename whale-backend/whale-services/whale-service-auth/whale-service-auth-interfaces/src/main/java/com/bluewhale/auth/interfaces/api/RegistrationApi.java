package com.bluewhale.auth.interfaces.api;

import com.bluewhale.auth.interfaces.dto.request.RegisterRequest;
import com.bluewhale.auth.interfaces.dto.response.CaptchaResponse;
import com.bluewhale.auth.interfaces.dto.response.RegisterResponse;
import com.bluewhale.auth.interfaces.dto.response.RegistrationPolicyResponse;
import com.bluewhale.common.core.result.Result;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;

/**
 * 自助注册 API 契约：登录前查询租户注册策略与创建账号。
 *
 * <p>两个端点均免 JWT，由网关白名单放行；租户可用性、开关与口令策略仍由应用层校验。</p>
 *
 * @author BlueWhale
 */
@RequestMapping(path = "/auth/v{version}", version = "1")
public interface RegistrationApi {

    /**
     * 查询指定租户的注册策略
     *
     * @param tenantCode 租户编码，空表示默认租户
     * @return 注册策略
     */
    @GetMapping("/register/policy")
    Result<RegistrationPolicyResponse> policy(@RequestParam(required = false) String tenantCode);

    /**
     * 签发注册验证码（登录前调用，租户开启验证码时前端在注册表单展示）
     *
     * @return 验证码挑战
     */
    @GetMapping("/register/captcha")
    Result<CaptchaResponse> captcha();

    /**
     * 自助注册账号
     *
     * @param request 注册请求
     * @return 注册结果（不含令牌）
     */
    @PostMapping("/register")
    Result<RegisterResponse> register(@Valid @RequestBody RegisterRequest request);
}

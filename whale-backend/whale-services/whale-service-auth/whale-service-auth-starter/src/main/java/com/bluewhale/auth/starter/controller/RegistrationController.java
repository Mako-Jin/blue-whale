package com.bluewhale.auth.starter.controller;

import com.bluewhale.auth.application.model.command.RegisterCommand;
import com.bluewhale.auth.application.model.result.CaptchaChallengeResult;
import com.bluewhale.auth.application.model.result.RegisterResult;
import com.bluewhale.auth.application.model.result.RegistrationPolicyResult;
import com.bluewhale.auth.application.service.RegistrationAppService;
import com.bluewhale.auth.application.service.RegistrationCaptchaService;
import com.bluewhale.auth.interfaces.api.RegistrationApi;
import com.bluewhale.auth.interfaces.dto.request.RegisterRequest;
import com.bluewhale.auth.interfaces.dto.response.CaptchaResponse;
import com.bluewhale.auth.interfaces.dto.response.RegisterResponse;
import com.bluewhale.auth.interfaces.dto.response.RegistrationPolicyResponse;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.Result;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 自助注册接口实现（Web 适配层）：只做协议适配与 DTO 转换，业务规则在应用层。
 *
 * <p>两个端点均在网关白名单内，免 JWT；注册请求体含明文口令，审计不记录参数。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequiredArgsConstructor
public class RegistrationController implements RegistrationApi {

    private final RegistrationAppService registrationAppService;
    private final RegistrationCaptchaService registrationCaptchaService;

    /**
     * 查询指定租户的注册策略
     *
     * @param tenantCode 租户编码，空表示默认租户
     * @return 注册策略
     */
    @Override
    public Result<RegistrationPolicyResponse> policy(@RequestParam(required = false) String tenantCode) {
        RegistrationPolicyResult result = registrationAppService.policy(tenantCode);
        RegistrationPolicyResponse response = new RegistrationPolicyResponse();
        response.setTenantCode(result.tenantCode());
        response.setTenantName(result.tenantName());
        response.setSelfRegisterEnabled(result.selfRegisterEnabled());
        response.setCaptchaEnabled(result.captchaEnabled());
        return Result.ok(response);
    }

    /**
     * 签发注册验证码
     *
     * @return 验证码挑战
     */
    @Override
    public Result<CaptchaResponse> captcha() {
        CaptchaChallengeResult result = registrationCaptchaService.issue();
        CaptchaResponse response = new CaptchaResponse();
        response.setCaptchaId(result.captchaId());
        response.setQuestion(result.question());
        response.setTtlSeconds(result.ttlSeconds());
        return Result.ok(response);
    }

    /**
     * 自助注册账号
     *
     * @param request 注册请求
     * @return 注册结果（不含令牌）
     */
    @Override
    @AuditLog(operation = "用户自助注册", type = OperateType.CREATE, targetType = "sys_user", recordParams = false)
    public Result<RegisterResponse> register(@Valid @RequestBody RegisterRequest request) {
        RegisterCommand registerCommand = new RegisterCommand(
            request.getTenantCode(),
            request.getUsername(),
            request.getPassword(),
            request.getNickname(),
            request.getEmail(),
            request.getCaptchaId(),
            request.getCaptchaAnswer()
        );
        RegisterResult result = registrationAppService.register(registerCommand);
        RegisterResponse response = new RegisterResponse();
        response.setUserId(result.userId());
        response.setUsername(result.username());
        response.setNickname(result.nickname());
        response.setTenantCode(result.tenantCode());
        return Result.ok(response);
    }
}

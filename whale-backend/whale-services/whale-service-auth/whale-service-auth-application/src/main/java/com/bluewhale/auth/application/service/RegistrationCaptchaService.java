package com.bluewhale.auth.application.service;

import com.bluewhale.auth.application.model.result.CaptchaChallengeResult;
import com.bluewhale.auth.application.port.CaptchaStore;
import com.bluewhale.auth.application.port.TenantConfigRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.security.SecureRandom;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * 注册验证码服务：租户开关控制，算术题目 + 一次性校验，用于自助注册轻量防刷。
 *
 * <p>开关存放于租户配置 {@value #CAPTCHA_CONFIG_KEY}，未配置视为关闭，避免升级后
 * 既有注册链路被强制中断。题目与答案只保存在服务端（Redis），前端仅拿到题面与 ID；
 * 校验成功后立即失效，重复提交同一验证码将被拒绝。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class RegistrationCaptchaService {

    /** 租户注册验证码开关配置键（sys_tenant_config） */
    public static final String CAPTCHA_CONFIG_KEY = "auth.register.captcha-enabled";

    /** 验证码有效期（秒） */
    private static final long TTL_SECONDS = 300L;

    /** 操作数上限（题目为个位数加法，便于人工识别） */
    private static final int MAX_OPERAND = 9;

    /** 随机数生成器 */
    private final SecureRandom random = new SecureRandom();

    private final TenantConfigRepository tenantConfigRepository;
    private final CaptchaStore captchaStore;

    /**
     * 读取租户注册验证码开关（未配置视为关闭）
     *
     * @param tenantId 租户 ID
     * @return 开启返回 true
     */
    public boolean isEnabled(Long tenantId) {
        Map<String, String> values = tenantConfigRepository.findValues(tenantId, List.of(CAPTCHA_CONFIG_KEY));
        String raw = values.get(CAPTCHA_CONFIG_KEY);
        return raw != null && "true".equalsIgnoreCase(raw.trim());
    }

    /**
     * 签发一道算术验证码
     *
     * @return 验证码挑战结果
     */
    public CaptchaChallengeResult issue() {
        int left = random.nextInt(MAX_OPERAND) + 1;
        int right = random.nextInt(MAX_OPERAND) + 1;
        String captchaId = UUID.randomUUID().toString();
        captchaStore.save(captchaId, String.valueOf(left + right), TTL_SECONDS);
        return new CaptchaChallengeResult(captchaId, left + " + " + right + " = ?", TTL_SECONDS);
    }

    /**
     * 校验验证码；租户未开启时直接放行
     *
     * @param tenantId 租户 ID
     * @param captchaId 验证码 ID
     * @param captchaAnswer 用户提交的答案
     */
    public void verifyOrThrow(Long tenantId, String captchaId, String captchaAnswer) {
        if (!isEnabled(tenantId)) {
            return;
        }
        if (!StringUtils.hasText(captchaId) || !StringUtils.hasText(captchaAnswer)) {
            throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "auth.register.captcha-required",
                    "请填写验证码");
        }
        if (!captchaStore.verifyAndConsume(captchaId.trim(), captchaAnswer.trim())) {
            log.warn("注册验证码校验失败: tenantId={}, captchaId={}", tenantId, captchaId);
            throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "auth.register.captcha-invalid",
                    "验证码错误或已过期，请刷新后重试");
        }
    }
}

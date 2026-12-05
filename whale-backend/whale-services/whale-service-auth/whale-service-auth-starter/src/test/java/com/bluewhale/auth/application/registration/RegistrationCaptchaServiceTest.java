package com.bluewhale.auth.application.registration;

import com.bluewhale.auth.application.model.result.CaptchaChallengeResult;
import com.bluewhale.auth.application.port.CaptchaStore;
import com.bluewhale.auth.application.port.TenantConfigRepository;
import com.bluewhale.auth.application.service.RegistrationCaptchaService;
import com.bluewhale.common.core.exception.BizException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 注册验证码服务单元测试：开关、题目签发、缺失/错误/正确校验与一次性消费。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class RegistrationCaptchaServiceTest {

    private static final long TENANT_ID = 2L;
    private static final String KEY = RegistrationCaptchaService.CAPTCHA_CONFIG_KEY;

    @Mock
    private TenantConfigRepository tenantConfigRepository;

    @Mock
    private CaptchaStore captchaStore;

    @InjectMocks
    private RegistrationCaptchaService service;

    @Test
    @DisplayName("isEnabled：配置为 true 时开启，未配置默认关闭")
    void isEnabledReadsTenantConfig() {
        when(tenantConfigRepository.findValues(TENANT_ID, List.of(KEY))).thenReturn(Map.of(KEY, "true"));
        assertTrue(service.isEnabled(TENANT_ID));

        when(tenantConfigRepository.findValues(TENANT_ID, List.of(KEY))).thenReturn(Map.of());
        assertFalse(service.isEnabled(TENANT_ID));
    }

    @Test
    @DisplayName("issue：题目与答案一致并按 TTL 保存")
    void issueSavesAnswer() {
        CaptchaChallengeResult result = service.issue();

        ArgumentCaptor<String> answer = ArgumentCaptor.forClass(String.class);
        verify(captchaStore).save(eq(result.captchaId()), answer.capture(), eq(300L));
        assertEquals(sumOf(result.question()), answer.getValue());
        assertTrue(result.question().endsWith(" = ?"));
    }

    @Test
    @DisplayName("verifyOrThrow：开关关闭时直接放行")
    void verifySkippedWhenDisabled() {
        when(tenantConfigRepository.findValues(TENANT_ID, List.of(KEY))).thenReturn(Map.of());

        service.verifyOrThrow(TENANT_ID, "cid", "9");

        verify(captchaStore, never()).verifyAndConsume(anyString(), anyString());
    }

    @Test
    @DisplayName("verifyOrThrow：缺失验证码时拒绝")
    void verifyRejectsMissing() {
        when(tenantConfigRepository.findValues(TENANT_ID, List.of(KEY))).thenReturn(Map.of(KEY, "true"));

        assertThrows(BizException.class, () -> service.verifyOrThrow(TENANT_ID, null, null));
    }

    @Test
    @DisplayName("verifyOrThrow：错误或过期验证码时拒绝")
    void verifyRejectsMismatch() {
        when(tenantConfigRepository.findValues(TENANT_ID, List.of(KEY))).thenReturn(Map.of(KEY, "true"));
        when(captchaStore.verifyAndConsume("cid", "9")).thenReturn(false);

        assertThrows(BizException.class, () -> service.verifyOrThrow(TENANT_ID, "cid", " 9 "));
    }

    @Test
    @DisplayName("verifyOrThrow：答案正确时通过")
    void verifyAcceptsCorrect() {
        when(tenantConfigRepository.findValues(TENANT_ID, List.of(KEY))).thenReturn(Map.of(KEY, "true"));
        when(captchaStore.verifyAndConsume("cid", "9")).thenReturn(true);

        service.verifyOrThrow(TENANT_ID, "cid", " 9 ");
    }

    /**
     * 从题面解析两个个位数并求和
     *
     * @param question 题面，如 {@code 3 + 7 = ?}
     * @return 两数之和
     */
    private String sumOf(String question) {
        String[] parts = question.replace(" = ?", "").split(" \\+ ");
        return String.valueOf(Integer.parseInt(parts[0].trim()) + Integer.parseInt(parts[1].trim()));
    }
}

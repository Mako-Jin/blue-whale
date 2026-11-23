package com.bluewhale.common.i18n;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.context.i18n.LocaleContextHolder;

import java.util.Locale;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

/**
 * 结果对象文案本地化测试。
 */
class ResultMessagesTest {

    @AfterEach
    void clearLocale() {
        LocaleContextHolder.resetLocaleContext();
    }

    @Test
    @DisplayName("请求语言为英文时解析英文结果文案")
    void shouldResolveEnglishByRequestLocale() {
        LocaleContextHolder.setLocale(Locale.US);
        assertEquals("Unregistered job code: crm.snapshot",
                ResultMessages.text("result.common.job.code-not-registered", "未注册的任务编码: {0}", "crm.snapshot"));
        assertEquals("Channel circuit breaker is open: SMS",
                ResultMessages.text("result.message.guard.circuit-open", "渠道熔断中: {0}", "SMS"));
    }

    @Test
    @DisplayName("请求语言为中文时解析中文结果文案")
    void shouldResolveChineseByRequestLocale() {
        LocaleContextHolder.setLocale(Locale.SIMPLIFIED_CHINESE);
        assertEquals("未注册的任务编码: crm.snapshot",
                ResultMessages.text("result.common.job.code-not-registered", "未注册的任务编码: {0}", "crm.snapshot"));
    }

    @Test
    @DisplayName("没有请求语言上下文时固定中文，不受 JVM 默认语言影响")
    void shouldFallbackToChineseWithoutLocaleContext() {
        Locale original = Locale.getDefault();
        try {
            Locale.setDefault(Locale.US);
            LocaleContextHolder.resetLocaleContext();
            assertEquals("审计日志导出失败，请稍后重试",
                    ResultMessages.text("result.audit.export-failed", "审计日志导出失败，请稍后重试"));
        } finally {
            Locale.setDefault(original);
        }
    }

    @Test
    @DisplayName("词条缺失时渲染中文兜底，不泄露占位符")
    void shouldRenderChineseFallbackWhenKeyMissing() {
        LocaleContextHolder.setLocale(Locale.US);
        assertEquals("任务 crm.snapshot 失败",
                ResultMessages.text("result.not.exists", "任务 {0} 失败", "crm.snapshot"));
    }

    @Test
    @DisplayName("英文词条与中文兜底必须不同（负向验证：翻译未落地时失败）")
    void shouldHaveTranslatedEnglishText() {
        LocaleContextHolder.setLocale(Locale.US);
        String english = ResultMessages.text("result.message.channel.email-disabled", "邮件渠道未启用");
        LocaleContextHolder.setLocale(Locale.SIMPLIFIED_CHINESE);
        String chinese = ResultMessages.text("result.message.channel.email-disabled", "邮件渠道未启用");
        assertNotEquals(chinese, english);
    }
}

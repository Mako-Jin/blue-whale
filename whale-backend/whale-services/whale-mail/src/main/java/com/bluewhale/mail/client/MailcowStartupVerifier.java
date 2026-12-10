package com.bluewhale.mail.client;

import com.bluewhale.mail.config.MailProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import javax.net.ssl.SSLException;
import java.net.ConnectException;
import java.net.SocketTimeoutException;
import java.net.URI;
import java.net.UnknownHostException;
import java.util.ArrayList;
import java.util.List;

/**
 * Mailcow 启动连通性校验。
 *
 * <p>只在 {@code WHALE_MAIL_MAILCOW_ENABLED=true} 时执行：用只读版本接口确认
 * 「配置看起来对」确实能连上，避免代开能力带着错误配置上线。</p>
 *
 * <p>探测失败默认只告警、不阻止启动——Mailcow 不可达不应该拖垮读信、搜索等
 * 不依赖它的能力；生产强依赖自动代开时把 {@code FAIL_FAST=true} 打开。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class MailcowStartupVerifier {

    /** 邮箱服务配置 */
    private final MailProperties properties;

    /** Mailcow 客户端 */
    private final MailcowClient mailcowClient;

    /**
     * 应用就绪后执行一次探测
     */
    @EventListener(ApplicationReadyEvent.class)
    public void verify() {
        MailProperties.Mailcow config = properties.getMailcow();
        if (!config.isEnabled()) {
            return;
        }
        if (!config.isVerifyOnStartup()) {
            log.info("Mailcow 启动探测已关闭（WHALE_MAIL_MAILCOW_VERIFY_ON_STARTUP=false）");
            return;
        }
        String missing = missingConfig(config);
        if (!missing.isEmpty()) {
            handleFailure("Mailcow 代开已启用但配置不完整：" + missing, null);
            return;
        }
        try {
            String version = mailcowClient.probe();
            log.info("Mailcow 连通性正常: host={}, version={}", hostOf(config.getBaseUrl()), version);
        } catch (RuntimeException e) {
            handleFailure("Mailcow 连通性探测失败: " + classify(e), e);
        }
    }

    /**
     * 收集代开必需但缺失的配置项
     *
     * @param config Mailcow 配置
     * @return 缺失项提示，逗号分隔；无缺失返回空串
     */
    private String missingConfig(MailProperties.Mailcow config) {
        List<String> missing = new ArrayList<>();
        if (!StringUtils.hasText(config.getBaseUrl())) {
            missing.add("WHALE_MAIL_MAILCOW_BASE_URL");
        }
        if (!StringUtils.hasText(config.getApiKey())) {
            missing.add("WHALE_MAIL_MAILCOW_API_KEY");
        }
        if (!StringUtils.hasText(properties.getDefaultDomain())) {
            missing.add("WHALE_MAIL_DOMAIN");
        }
        return String.join(", ", missing);
    }

    /**
     * 按 fail-fast 策略处理探测失败
     *
     * @param message 失败描述（不含 Key 与响应体）
     * @param cause 原始异常，可为 null
     */
    private void handleFailure(String message, RuntimeException cause) {
        if (properties.getMailcow().isFailFast()) {
            throw new IllegalStateException(message, cause);
        }
        if (cause == null) {
            log.error("{}（FAIL_FAST=false，服务继续启动，代开能力不可用）", message);
        } else {
            log.error("{}（FAIL_FAST=false，服务继续启动，代开能力不可用）", message, cause);
        }
    }

    /**
     * 把探测异常归类成可操作的提示
     *
     * @param error 探测异常
     * @return 可读原因
     */
    private String classify(Throwable error) {
        Throwable current = error;
        while (current != null) {
            if (current instanceof SSLException) {
                return "TLS 证书校验失败，请确认 truststore 包含 Mailcow 证书";
            }
            if (current instanceof UnknownHostException) {
                return "DNS 解析失败";
            }
            if (current instanceof ConnectException) {
                return "连接被拒绝或网络不可达";
            }
            if (current instanceof SocketTimeoutException) {
                return "连接超时";
            }
            current = current.getCause();
        }
        return error.getMessage();
    }

    /**
     * 从基址中提取主机名用于日志，避免打印完整 URL
     *
     * @param baseUrl 基址
     * @return 主机名
     */
    private String hostOf(String baseUrl) {
        try {
            String host = URI.create(baseUrl).getHost();
            return host == null ? baseUrl : host;
        } catch (IllegalArgumentException e) {
            return baseUrl;
        }
    }
}

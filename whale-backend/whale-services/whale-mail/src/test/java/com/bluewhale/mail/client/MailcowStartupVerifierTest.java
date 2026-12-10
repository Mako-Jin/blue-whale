package com.bluewhale.mail.client;

import com.bluewhale.mail.config.MailProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.ResourceAccessException;

import javax.net.ssl.SSLHandshakeException;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * Mailcow 启动连通性校验测试。
 *
 * @author BlueWhale
 */
class MailcowStartupVerifierTest {

    private MailProperties properties;

    private MailcowClient client;

    private MailcowStartupVerifier verifier;

    @BeforeEach
    void setUp() {
        properties = new MailProperties();
        properties.setDefaultDomain("bluewhale.local");
        MailProperties.Mailcow config = properties.getMailcow();
        config.setEnabled(true);
        config.setBaseUrl("https://mail.bluewhale.local");
        config.setApiKey("test-key");
        client = mock(MailcowClient.class);
        verifier = new MailcowStartupVerifier(properties, client);
    }

    @Test
    @DisplayName("开关关闭时不探测")
    void shouldSkipWhenDisabled() {
        properties.getMailcow().setEnabled(false);

        verifier.verify();

        verifyNoInteractions(client);
    }

    @Test
    @DisplayName("显式关闭启动探测时不探测")
    void shouldSkipWhenVerifyDisabled() {
        properties.getMailcow().setVerifyOnStartup(false);

        verifier.verify();

        verifyNoInteractions(client);
    }

    @Test
    @DisplayName("探测成功不抛异常")
    void shouldPassWhenProbeSucceeds() {
        when(client.probe()).thenReturn("2026-11");

        assertDoesNotThrow(() -> verifier.verify());
        verify(client).probe();
    }

    @Test
    @DisplayName("fail-fast 开启时探测失败阻止启动")
    void shouldFailStartupWhenFailFast() {
        properties.getMailcow().setFailFast(true);
        when(client.probe()).thenThrow(new IllegalStateException("boom"));

        assertThrows(IllegalStateException.class, () -> verifier.verify());
    }

    @Test
    @DisplayName("fail-fast 关闭时探测失败不阻止启动")
    void shouldContinueWhenNotFailFast() {
        when(client.probe()).thenThrow(new IllegalStateException("boom"));

        assertDoesNotThrow(() -> verifier.verify());
    }

    @Test
    @DisplayName("缺 API Key 时不发起探测")
    void shouldSkipProbeWhenApiKeyMissing() {
        properties.getMailcow().setApiKey("");
        properties.getMailcow().setFailFast(true);

        assertThrows(IllegalStateException.class, () -> verifier.verify());
        verify(client, never()).probe();
    }

    @Test
    @DisplayName("缺基址时不发起探测")
    void shouldSkipProbeWhenBaseUrlMissing() {
        properties.getMailcow().setBaseUrl("");

        assertDoesNotThrow(() -> verifier.verify());
        verify(client, never()).probe();
    }

    @Test
    @DisplayName("缺默认域名时按 fail-fast 策略处理")
    void shouldTreatMissingDomainAsConfigurationError() {
        properties.setDefaultDomain("");
        properties.getMailcow().setFailFast(true);

        assertThrows(IllegalStateException.class, () -> verifier.verify());
        verify(client, never()).probe();
    }

    @Test
    @DisplayName("TLS 失败给出 truststore 提示")
    void shouldClassifyTlsFailure() {
        properties.getMailcow().setFailFast(true);
        when(client.probe()).thenThrow(new ResourceAccessException("io",
                new SSLHandshakeException("unable to find valid certification path")));

        IllegalStateException error = assertThrows(IllegalStateException.class, () -> verifier.verify());
        assertTrue(error.getMessage().contains("truststore"));
    }
}

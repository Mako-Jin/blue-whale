package com.bluewhale.mail.support;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.mail.po.MailAccountPo;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.core.env.Environment;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 凭据解析测试：secretRef 优先、密文回退、过短与未配置快速失败。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class MailCredentialResolverTest {

    @Mock
    private Environment environment;

    @Mock
    private MailSecretCipher secretCipher;

    @InjectMocks
    private MailCredentialResolver resolver;

    @Test
    @DisplayName("secretRef 有值时优先读配置，不触碰密文")
    void shouldPreferSecretRef() {
        MailAccountPo account = new MailAccountPo();
        account.setSecretRef("mail.pwd.ref");
        account.setSecretCipher("ENC(xxx)");
        when(environment.getProperty("mail.pwd.ref")).thenReturn("ref-password");
        assertEquals("ref-password", resolver.resolve(account));
        verify(secretCipher, never()).decrypt(anyString());
    }

    @Test
    @DisplayName("secretRef 为空时解密 secretCipher")
    void shouldFallbackToCipher() {
        MailAccountPo account = new MailAccountPo();
        account.setSecretCipher("ENC(xxx)");
        when(secretCipher.decrypt("ENC(xxx)")).thenReturn("secret-password");
        assertEquals("secret-password", resolver.resolve(account));
    }

    @Test
    @DisplayName("解密结果过短时拒绝")
    void shouldRejectShortDecryptedPassword() {
        MailAccountPo account = new MailAccountPo();
        account.setSecretCipher("ENC(xxx)");
        when(secretCipher.decrypt("ENC(xxx)")).thenReturn("123");
        assertThrows(BizException.class, () -> resolver.resolve(account));
    }

    @Test
    @DisplayName("secretRef 解析不到值时拒绝")
    void shouldRejectUnresolvedRef() {
        MailAccountPo account = new MailAccountPo();
        account.setSecretRef("missing.ref");
        when(environment.getProperty("missing.ref")).thenReturn(null);
        assertThrows(BizException.class, () -> resolver.resolve(account));
    }

    @Test
    @DisplayName("secretRef 值过短时拒绝")
    void shouldRejectShortRefValue() {
        MailAccountPo account = new MailAccountPo();
        account.setSecretRef("short.ref");
        when(environment.getProperty("short.ref")).thenReturn("123");
        assertThrows(BizException.class, () -> resolver.resolve(account));
    }

    @Test
    @DisplayName("两种凭据都为空时拒绝")
    void shouldRejectWhenNoCredentialConfigured() {
        assertThrows(BizException.class, () -> resolver.resolve(new MailAccountPo()));
    }
}

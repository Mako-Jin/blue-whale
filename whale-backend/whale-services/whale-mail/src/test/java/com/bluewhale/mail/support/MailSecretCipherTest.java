package com.bluewhale.mail.support;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.security.crypto.ConfigEncryptionSettings;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.core.env.Environment;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * 邮箱口令加解密测试：密钥缺失快速失败、加密往返、空入参拒绝。
 *
 * @author BlueWhale
 */
class MailSecretCipherTest {

    /** 测试密钥（长度满足默认最小 16 位，且不是占位值） */
    private static final String TEST_KEY = "unit-test-secret-key-0123456789";

    @Test
    @DisplayName("密钥缺失时加密直接抛业务异常，不降级明文")
    void shouldFailWhenKeyMissing() {
        Environment environment = mock(Environment.class);
        when(environment.getProperty(ConfigEncryptionSettings.ENV_KEY)).thenReturn(null);
        MailSecretCipher cipher = new MailSecretCipher(environment);
        BizException error = assertThrows(BizException.class, () -> cipher.encrypt("password123"));
        assertTrue(error.getMessage().contains(ConfigEncryptionSettings.ENV_KEY));
    }

    @Test
    @DisplayName("加密后可按同一密钥解密还原")
    void shouldRoundTrip() {
        Environment environment = mock(Environment.class);
        when(environment.getProperty(ConfigEncryptionSettings.ENV_KEY)).thenReturn(TEST_KEY);
        MailSecretCipher cipher = new MailSecretCipher(environment);
        String encrypted = cipher.encrypt("password123");
        assertTrue(encrypted.startsWith("ENC("));
        assertTrue(encrypted.endsWith(")"));
        assertEquals("password123", cipher.decrypt(encrypted));
    }

    @Test
    @DisplayName("空明文与空密文均被拒绝")
    void shouldRejectBlankInput() {
        MailSecretCipher cipher = new MailSecretCipher(mock(Environment.class));
        assertThrows(BizException.class, () -> cipher.encrypt(" "));
        assertThrows(BizException.class, () -> cipher.decrypt(null));
    }
}

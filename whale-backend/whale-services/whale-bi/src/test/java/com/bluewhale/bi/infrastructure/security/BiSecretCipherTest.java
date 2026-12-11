package com.bluewhale.bi.infrastructure.security;

import com.bluewhale.bi.config.BiProperties;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.common.core.exception.BizException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.security.SecureRandom;
import java.util.Base64;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * 数据源密码 AES-256-GCM 加解密单测。
 *
 * @author BlueWhale
 */
class BiSecretCipherTest {

    @Test
    @DisplayName("加密后解密回环一致，且两次加密密文不同")
    void encryptAndDecryptShouldRoundTrip() {
        AesGcmSecretCipher cipher = new AesGcmSecretCipher(properties(randomKey()));
        String first = cipher.encrypt("readonly-pass");
        String second = cipher.encrypt("readonly-pass");
        assertEquals("readonly-pass", cipher.decrypt(first));
        assertNotEquals(first, second, "每次加密必须使用随机 IV");
    }

    @Test
    @DisplayName("未配置主密钥时保存密码失败")
    void missingKeyShouldFail() {
        AesGcmSecretCipher cipher = new AesGcmSecretCipher(properties(""));
        BizException exception = assertThrows(BizException.class, () -> cipher.encrypt("readonly-pass"));
        assertEquals(BiErrorCode.SECRET_KEY_MISSING, exception.getCode());
    }

    @Test
    @DisplayName("错误密钥解密失败")
    void wrongKeyShouldFailToDecrypt() {
        AesGcmSecretCipher encoder = new AesGcmSecretCipher(properties(randomKey()));
        AesGcmSecretCipher decoder = new AesGcmSecretCipher(properties(randomKey()));
        String cipherText = encoder.encrypt("readonly-pass");
        BizException exception = assertThrows(BizException.class, () -> decoder.decrypt(cipherText));
        assertEquals(BiErrorCode.SECRET_DECRYPT_FAILED, exception.getCode());
    }

    /**
     * 构造只带主密钥的配置。
     *
     * @param secretKey Base64 主密钥
     * @return 配置
     */
    private BiProperties properties(String secretKey) {
        BiProperties properties = new BiProperties();
        properties.getSecurity().setSecretKey(secretKey);
        return properties;
    }

    /**
     * 生成随机 32 字节主密钥的 Base64 文本。
     *
     * @return Base64 主密钥
     */
    private String randomKey() {
        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);
        return Base64.getEncoder().encodeToString(key);
    }
}

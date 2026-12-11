package com.bluewhale.bi.infrastructure.security;

import com.bluewhale.bi.config.BiProperties;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.security.BiSecretCipher;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * AES-256-GCM 敏感配置加解密实现。
 *
 * <p><b>三个约束</b>：</p>
 * <ul>
 *   <li>主密钥只来自 {@code whale.bi.security.secret-key}（Base64 32 字节），不进库、不进镜像；</li>
 *   <li>密钥缺失或长度不对时<b>必须失败</b>，不允许明文落库或空口令降级；</li>
 *   <li>密文格式固定 {@code base64(iv):base64(ciphertext)}，每次加密都用随机 12 字节 IV
 *       （GCM 的 IV 复用会直接泄露明文异或关系）。</li>
 * </ul>
 *
 * <p>报错只带配置项名与格式说明，绝不回显密钥或密文。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class AesGcmSecretCipher implements BiSecretCipher {

    /** 加密算法 */
    private static final String ALGORITHM = "AES";

    /** GCM 变换 */
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";

    /** 随机源 */
    private static final SecureRandom RANDOM = new SecureRandom();

    /** IV 长度（GCM 推荐 12 字节） */
    private static final int IV_LENGTH = 12;

    /** 认证标签长度（位） */
    private static final int TAG_LENGTH_BITS = 128;

    /** 密钥长度（AES-256） */
    private static final int KEY_LENGTH_BYTES = 32;

    /** IV 与密文分隔符 */
    private static final char SEPARATOR = ':';

    private final BiProperties properties;

    @Override
    public String encrypt(String plainText) {
        if (!StringUtils.hasText(plainText)) {
            throw BiErrorCode.exception(BiErrorCode.SECRET_ENCRYPT_FAILED, "待加密内容为空");
        }
        byte[] iv = new byte[IV_LENGTH];
        RANDOM.nextBytes(iv);
        try {
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.ENCRYPT_MODE, key(), new GCMParameterSpec(TAG_LENGTH_BITS, iv));
            byte[] encrypted = cipher.doFinal(plainText.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(iv)
                    + SEPARATOR
                    + Base64.getEncoder().encodeToString(encrypted);
        } catch (GeneralSecurityException exception) {
            throw BiErrorCode.exception(BiErrorCode.SECRET_ENCRYPT_FAILED, exception.getMessage());
        }
    }

    @Override
    public String decrypt(String cipherText) {
        if (!StringUtils.hasText(cipherText)) {
            throw BiErrorCode.exception(BiErrorCode.SECRET_DECRYPT_FAILED, "密文为空");
        }
        int separator = cipherText.indexOf(SEPARATOR);
        if (separator <= 0 || separator == cipherText.length() - 1) {
            throw BiErrorCode.exception(BiErrorCode.SECRET_DECRYPT_FAILED, "密文格式应为 base64(iv):base64(密文)");
        }
        try {
            byte[] iv = Base64.getDecoder().decode(cipherText.substring(0, separator));
            byte[] encrypted = Base64.getDecoder().decode(cipherText.substring(separator + 1));
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(TAG_LENGTH_BITS, iv));
            return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
        } catch (GeneralSecurityException | IllegalArgumentException exception) {
            throw BiErrorCode.exception(BiErrorCode.SECRET_DECRYPT_FAILED, exception.getMessage());
        }
    }

    /**
     * 解析主密钥。
     *
     * @return AES 密钥
     * @throws com.bluewhale.common.core.exception.BizException 未配置、非 Base64 或长度不是 32 字节
     */
    private SecretKeySpec key() {
        String configured = properties.getSecurity().getSecretKey();
        if (!StringUtils.hasText(configured)) {
            throw BiErrorCode.exception(BiErrorCode.SECRET_KEY_MISSING);
        }
        byte[] decoded;
        try {
            decoded = Base64.getDecoder().decode(configured.trim());
        } catch (IllegalArgumentException exception) {
            throw BiErrorCode.exception(BiErrorCode.SECRET_KEY_MISSING, "密钥不是合法的 Base64 文本");
        }
        if (decoded.length != KEY_LENGTH_BYTES) {
            throw BiErrorCode.exception(BiErrorCode.SECRET_KEY_MISSING, "密钥长度必须为 32 字节（AES-256）");
        }
        return new SecretKeySpec(decoded, ALGORITHM);
    }
}

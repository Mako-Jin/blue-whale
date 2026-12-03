package com.bluewhale.map.config;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.map.common.MapErrorCode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;

/**
 * 供应商 Key 的加解密工具（AES-GCM）。
 *
 * <p><b>密钥为什么来自环境变量。</b>密文与解密密钥若放在同一个库里，等于没加密；
 * 只有把密钥放在部署环境（{@code WHALE_MAP_SECRET_KEY}），数据库备份泄露时才不至于
 * 连带供应商账号一起泄露。密钥未配置时，数据库里的 Key 不可用，但环境变量注入的
 * Key 仍然生效——加密能力缺失不应该让整张地图停摆。</p>
 *
 * <p><b>密文格式</b>：{@code Base64(iv || ciphertext)}，iv 固定 12 字节，GCM tag 128 位。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class MapSecretCipher {

    /** 算法 */
    private static final String ALGORITHM = "AES";

    /** 变换式：GCM 自带完整性校验，篡改密文会直接抛错而不是解出乱码 */
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";

    /** GCM 推荐 iv 长度（字节） */
    private static final int IV_LENGTH = 12;

    /** GCM 认证标签长度（位） */
    private static final int TAG_BITS = 128;

    /** 随机源 */
    private static final SecureRandom RANDOM = new SecureRandom();

    /** 解密密钥；未配置或格式非法时为 {@code null} */
    private final SecretKey key;

    /**
     * 按环境变量配置构建
     *
     * @param rawKey Base64 编码的 16/24/32 字节密钥（可空）
     */
    public MapSecretCipher(@Value("${whale.map.secret-key:}") String rawKey) {
        this.key = parse(rawKey);
    }

    /**
     * 加密能力是否可用
     *
     * @return 密钥已正确配置返回 {@code true}
     */
    public boolean available() {
        return key != null;
    }

    /**
     * 加密明文
     *
     * @param plain 明文（可空）
     * @return Base64 密文；入参为空返回 {@code null}
     * @throws BizException 密钥未配置时抛出
     */
    public String encrypt(String plain) {
        if (!StringUtils.hasText(plain)) {
            return null;
        }
        if (key == null) {
            throw new BizException(MapErrorCode.SECRET_KEY_UNAVAILABLE, "map.secret.unavailable",
                    "未配置 WHALE_MAP_SECRET_KEY，无法加密供应商 Key");
        }
        try {
            byte[] iv = new byte[IV_LENGTH];
            RANDOM.nextBytes(iv);
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            byte[] encrypted = cipher.doFinal(plain.getBytes(StandardCharsets.UTF_8));
            byte[] out = ByteBuffer.allocate(iv.length + encrypted.length).put(iv).put(encrypted).array();
            return Base64.getEncoder().encodeToString(out);
        } catch (Exception ex) {
            throw new BizException(MapErrorCode.SECRET_KEY_UNAVAILABLE, "map.secret.encrypt-failed",
                    "供应商 Key 加密失败（" + ex.getClass().getSimpleName() + "）");
        }
    }

    /**
     * 解密密文
     *
     * @param cipherText Base64 密文（可空）
     * @return 明文；密钥缺失或密文非法返回 {@code null}
     */
    public String decrypt(String cipherText) {
        if (key == null || !StringUtils.hasText(cipherText)) {
            return null;
        }
        try {
            byte[] raw = Base64.getDecoder().decode(cipherText.trim());
            if (raw.length <= IV_LENGTH) {
                return null;
            }
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, Arrays.copyOfRange(raw, 0, IV_LENGTH)));
            byte[] plain = cipher.doFinal(Arrays.copyOfRange(raw, IV_LENGTH, raw.length));
            return new String(plain, StandardCharsets.UTF_8);
        } catch (Exception ex) {
            log.warn("供应商 Key 解密失败，按未配置处理：{}", ex.getClass().getSimpleName());
            return null;
        }
    }

    /**
     * 生成脱敏串：保留前 4 位与后 4 位
     *
     * @param text 原始 Key
     * @return 脱敏串；空值返回 {@code null}
     */
    public static String mask(String text) {
        if (!StringUtils.hasText(text)) {
            return null;
        }
        String trimmed = text.trim();
        if (trimmed.length() <= 8) {
            return "****";
        }
        return trimmed.substring(0, 4) + "****" + trimmed.substring(trimmed.length() - 4);
    }

    /**
     * 解析 Base64 密钥
     *
     * @param raw 原始配置
     * @return 密钥；未配置或长度非法返回 {@code null}
     */
    private static SecretKey parse(String raw) {
        if (!StringUtils.hasText(raw)) {
            log.info("WHALE_MAP_SECRET_KEY 未配置：供应商 Key 只能来自环境变量，页面保存需先配置密钥");
            return null;
        }
        try {
            byte[] bytes = Base64.getDecoder().decode(raw.trim());
            if (bytes.length != 16 && bytes.length != 24 && bytes.length != 32) {
                log.warn("WHALE_MAP_SECRET_KEY 长度非法（{} 字节），应为 16/24/32 字节的 Base64", bytes.length);
                return null;
            }
            return new SecretKeySpec(bytes, ALGORITHM);
        } catch (IllegalArgumentException ex) {
            log.warn("WHALE_MAP_SECRET_KEY 不是合法 Base64，已忽略");
            return null;
        }
    }
}

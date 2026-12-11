package com.bluewhale.bi.domain.security;

import com.bluewhale.bi.domain.exception.BiErrorCode;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.HexFormat;

/**
 * 嵌入与开放 API 的 HMAC-SHA256 签名工具。
 *
 * <p><b>两条签名口径</b>：</p>
 * <ul>
 *   <li>匿名嵌入：{@code sign = HMAC-SHA256(masterKey, shareCode|ts|nonce)}，主密钥来自
 *       {@code whale.bi.security.secret-key}，不落库；</li>
 *   <li>开放 API：{@code sign = HMAC-SHA256(secret, appKey|ts|nonce|sha256Hex(body))}，
 *       secret 为 AppSecret 明文，只在服务端解密后参与计算。</li>
 * </ul>
 *
 * <p>比较一律走 {@link MessageDigest#isEqual(byte[], byte[])}，避免按字符短路导致的时序侧信道。</p>
 *
 * @author BlueWhale
 */
public final class BiHmacSigner {

    /** 算法 */
    private static final String ALGORITHM = "HmacSHA256";

    /** 主密钥长度（与 AES-256-GCM 共用，Base64 32 字节） */
    private static final int MASTER_KEY_BYTES = 32;

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private BiHmacSigner() {
    }

    /**
     * 计算匿名嵌入签名。
     *
     * @param masterKeyBase64 主密钥（Base64 32 字节）
     * @param shareCode 分享编码
     * @param timestamp 时间戳（秒或毫秒字符串）
     * @param nonce 随机串
     * @return 十六进制小写签名
     * @throws com.bluewhale.common.core.exception.BizException 主密钥缺失或长度非法
     */
    public static String shareSignature(String masterKeyBase64, String shareCode, String timestamp, String nonce) {
        return hmacHex(decodeMasterKey(masterKeyBase64), shareCode + "|" + timestamp + "|" + nonce);
    }

    /**
     * 计算开放 API 签名。
     *
     * @param secret AppSecret 明文
     * @param appKey AppKey
     * @param timestamp 时间戳
     * @param nonce 随机串
     * @param body 原始请求体（GET 传空串）
     * @return 十六进制小写签名
     */
    public static String openApiSignature(String secret, String appKey, String timestamp, String nonce, String body) {
        String canonical = appKey + "|" + timestamp + "|" + nonce + "|" + sha256Hex(body);
        return hmacHex(secret.getBytes(StandardCharsets.UTF_8), canonical);
    }

    /**
     * 计算 SHA-256 十六进制摘要。
     *
     * @param text 原始文本
     * @return 十六进制小写摘要
     */
    public static String sha256Hex(String text) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(
                    text == null ? new byte[0] : text.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("SHA-256 不可用", exception);
        }
    }

    /**
     * 常量时间比较两个签名。
     *
     * @param expected 服务端计算值
     * @param actual 调用方传入值
     * @return 相等返回 {@code true}
     */
    public static boolean constantTimeEquals(String expected, String actual) {
        if (expected == null || actual == null) {
            return false;
        }
        return MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8),
                actual.getBytes(StandardCharsets.UTF_8));
    }

    /**
     * 解析主密钥（Base64 32 字节）。
     *
     * @param masterKeyBase64 主密钥
     * @return 密钥字节
     * @throws com.bluewhale.common.core.exception.BizException 缺失、非 Base64 或长度非法
     */
    public static byte[] decodeMasterKey(String masterKeyBase64) {
        if (masterKeyBase64 == null || masterKeyBase64.isBlank()) {
            throw BiErrorCode.exception(BiErrorCode.SECRET_KEY_MISSING);
        }
        byte[] decoded;
        try {
            decoded = Base64.getDecoder().decode(masterKeyBase64.trim());
        } catch (IllegalArgumentException exception) {
            throw BiErrorCode.exception(BiErrorCode.SECRET_KEY_MISSING, "密钥不是合法的 Base64 文本");
        }
        if (decoded.length != MASTER_KEY_BYTES) {
            throw BiErrorCode.exception(BiErrorCode.SECRET_KEY_MISSING, "密钥长度必须为 32 字节（AES-256）");
        }
        return decoded;
    }

    /**
     * 计算 HMAC-SHA256 十六进制签名。
     *
     * @param key 密钥字节
     * @param data 待签名文本
     * @return 十六进制小写签名
     */
    private static String hmacHex(byte[] key, String data) {
        try {
            Mac mac = Mac.getInstance(ALGORITHM);
            mac.init(new SecretKeySpec(key, ALGORITHM));
            return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("HmacSHA256 不可用", exception);
        }
    }
}

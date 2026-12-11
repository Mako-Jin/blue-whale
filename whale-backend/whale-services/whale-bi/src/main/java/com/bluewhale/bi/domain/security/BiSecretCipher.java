package com.bluewhale.bi.domain.security;

/**
 * 敏感配置加解密端口（数据源密码 / 开放应用密钥）。
 *
 * <p>明文只允许在服务端内存与出站连接之间存在；落库、日志、响应体一律只有密文或
 * {@code hasPassword} 布尔标记。</p>
 *
 * @author BlueWhale
 */
public interface BiSecretCipher {

    /**
     * 加密明文。
     *
     * @param plainText 明文
     * @return 密文 {@code base64(iv):base64(ciphertext)}
     * @throws com.bluewhale.common.core.exception.BizException 未配置密钥或加密失败
     */
    String encrypt(String plainText);

    /**
     * 解密密文。
     *
     * @param cipherText 密文 {@code base64(iv):base64(ciphertext)}
     * @return 明文
     * @throws com.bluewhale.common.core.exception.BizException 未配置密钥、密文非法或密钥不匹配
     */
    String decrypt(String cipherText);
}

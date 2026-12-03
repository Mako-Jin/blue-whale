package com.bluewhale.pdm.document.support;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * 图文档下载票据服务
 *
 * <p>票据为无状态 HMAC 令牌：{@code base64url(userId|documentId|versionId|expiresAt) + "." + 签名}，
 * 短时有效（默认 120s）并绑定用户/文档/版本，服务端不存票据，多实例无需共享存储。
 * 校验失败统一返回 403，避免通过错误文案区分「过期/越权/伪造」。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class PdmDownloadTicketService {

    /** 签名算法 */
    private static final String HMAC_ALGORITHM = "HmacSHA256";

    /** 载荷与签名分隔符 */
    private static final String SEPARATOR = ".";

    /** 载荷字段分隔符 */
    private static final String FIELD_SEPARATOR = "\\|";

    /** 载荷字段数 */
    private static final int FIELD_COUNT = 4;

    private final byte[] secret;

    private final long ttlSeconds;

    /**
     * 构造器：未配置密钥时生成进程内随机密钥（多实例部署必须显式配置统一密钥）。
     *
     * @param secret     签名密钥
     * @param ttlSeconds 票据有效期（秒）
     */
    public PdmDownloadTicketService(
            @Value("${whale.pdm.download-ticket.secret:}") String secret,
            @Value("${whale.pdm.download-ticket.ttl-seconds:120}") long ttlSeconds) {
        this.secret = StringUtils.hasText(secret)
                ? secret.getBytes(StandardCharsets.UTF_8) : randomSecret();
        this.ttlSeconds = ttlSeconds <= 0 ? 120L : ttlSeconds;
        if (!StringUtils.hasText(secret)) {
            log.warn("PDM 下载票据未配置 whale.pdm.download-ticket.secret，已使用进程内随机密钥；"
                    + "多实例部署必须配置统一密钥，否则跨实例票据会校验失败");
        }
    }

    /**
     * 票据有效期（秒）
     *
     * @return 有效期秒数
     */
    public long expiresInSeconds() {
        return ttlSeconds;
    }

    /**
     * 签发下载票据
     *
     * @param userId     用户 ID
     * @param documentId 文档 ID
     * @param versionId  版本 ID
     * @return 票据字符串
     */
    public String issue(Long userId, Long documentId, Long versionId) {
        long expiresAt = System.currentTimeMillis() / 1000 + ttlSeconds;
        String payload = userId + "|" + documentId + "|" + versionId + "|" + expiresAt;
        String encoded = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(payload.getBytes(StandardCharsets.UTF_8));
        return encoded + SEPARATOR + sign(encoded);
    }

    /**
     * 校验票据：签名、有效期与用户/文档/版本绑定关系。
     *
     * @param ticket     票据
     * @param userId     当前用户 ID
     * @param documentId 文档 ID
     * @param versionId  版本 ID
     */
    public void verify(String ticket, Long userId, Long documentId, Long versionId) {
        if (!StringUtils.hasText(ticket)) {
            throw invalidTicket();
        }
        int separatorIndex = ticket.lastIndexOf(SEPARATOR);
        if (separatorIndex <= 0 || separatorIndex == ticket.length() - 1) {
            throw invalidTicket();
        }
        String payloadPart = ticket.substring(0, separatorIndex);
        String providedSignature = ticket.substring(separatorIndex + 1);
        if (!MessageDigest.isEqual(sign(payloadPart).getBytes(StandardCharsets.UTF_8),
                providedSignature.getBytes(StandardCharsets.UTF_8))) {
            throw invalidTicket();
        }
        String payload;
        try {
            payload = new String(Base64.getUrlDecoder().decode(payloadPart), StandardCharsets.UTF_8);
        } catch (IllegalArgumentException ex) {
            throw invalidTicket();
        }
        String[] fields = payload.split(FIELD_SEPARATOR);
        if (fields.length != FIELD_COUNT
                || !String.valueOf(userId).equals(fields[0])
                || !String.valueOf(documentId).equals(fields[1])
                || !String.valueOf(versionId).equals(fields[2])) {
            throw invalidTicket();
        }
        try {
            if (Long.parseLong(fields[3]) < System.currentTimeMillis() / 1000) {
                throw invalidTicket();
            }
        } catch (NumberFormatException ex) {
            throw invalidTicket();
        }
    }

    /**
     * 计算载荷签名
     *
     * @param payload 待签名载荷
     * @return base64url 签名
     */
    private String sign(String payload) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALGORITHM);
            mac.init(new SecretKeySpec(secret, HMAC_ALGORITHM));
            return Base64.getUrlEncoder().withoutPadding()
                    .encodeToString(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("PDM 下载票据签名失败", ex);
        }
    }

    /**
     * 生成进程内随机密钥
     *
     * @return 32 字节随机密钥
     */
    private byte[] randomSecret() {
        byte[] generated = new byte[32];
        new SecureRandom().nextBytes(generated);
        return generated;
    }

    /**
     * 构造统一的无权异常
     *
     * @return 403 异常
     */
    private BizException invalidTicket() {
        return new BizException(ErrorCode.FORBIDDEN,
                "biz.pdm.document.download-ticket-invalid", "下载票据无效或已过期");
    }
}

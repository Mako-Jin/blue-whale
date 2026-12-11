package com.bluewhale.bi.domain.security;

import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.common.core.exception.BizException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Base64;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 签名工具测试：固定向量锁定「匿名嵌入」与「开放 API」两条签名口径。
 *
 * <p>向量由独立实现（.NET HMACSHA256）生成，避免测试自己算自己、改错也全绿。</p>
 *
 * @author BlueWhale
 */
class BiHmacSignerTest {

    /** 0x00..0x1F 的 Base64（32 字节主密钥） */
    private static final String MASTER_KEY = "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=";

    @Test
    @DisplayName("匿名嵌入签名命中固定向量")
    void shareSignatureMatchesVector() {
        assertEquals("15b7add517bdcc95ba4601bc450313b6590451a1beecbff2648e39669607fddf",
                BiHmacSigner.shareSignature(MASTER_KEY, "sabc123", "1700000000", "n1"));
    }

    @Test
    @DisplayName("开放 API 签名命中固定向量（含 body 的 SHA-256）")
    void openApiSignatureMatchesVector() {
        assertEquals("0ffbfab2f67df2880801ce432bc1f57a3288393568bd339f9ecb0a2cc33292c9",
                BiHmacSigner.sha256Hex("{\"datasetId\":1}"));
        assertEquals("00a8d02db92ee9a797602dd5475c81c815e9cabf670d2d274ca9a9772e55a8e8",
                BiHmacSigner.openApiSignature("test-secret", "bi_test", "1700000000", "n1",
                        "{\"datasetId\":1}"));
    }

    @Test
    @DisplayName("常量时间比较：相同返回 true，不同或空返回 false")
    void constantTimeEquals() {
        assertTrue(BiHmacSigner.constantTimeEquals("abc", "abc"));
        assertFalse(BiHmacSigner.constantTimeEquals("abc", "abd"));
        assertFalse(BiHmacSigner.constantTimeEquals(null, "abc"));
        assertFalse(BiHmacSigner.constantTimeEquals("abc", null));
    }

    @Test
    @DisplayName("主密钥缺失或长度非法时失败关闭")
    void decodeMasterKeyFailsClosed() {
        assertThrows(BizException.class, () -> BiHmacSigner.shareSignature("", "s", "1", "n"));
        String shortKey = Base64.getEncoder().encodeToString(new byte[16]);
        BizException exception = assertThrows(BizException.class,
                () -> BiHmacSigner.shareSignature(shortKey, "s", "1", "n"));
        assertEquals(BiErrorCode.SECRET_KEY_MISSING, exception.getCode());
    }
}

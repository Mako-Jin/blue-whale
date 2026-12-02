package com.bluewhale.erp.analytics.infrastructure.client;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

/**
 * {@link ReportFileClient} 断点续传会话标识单元测试。
 *
 * @author BlueWhale
 */
class ReportFileClientTest {

    @Test
    @DisplayName("同一文件指纹生成稳定 uploadId，支持跨调用续传")
    void shouldGenerateStableResumeUploadId() {
        String first = ReportFileClient.resumeUploadId("RPT-001-20261202.xlsx", 104857600L, "abcdef");
        String second = ReportFileClient.resumeUploadId("RPT-001-20261202.xlsx", 104857600L, "abcdef");

        assertEquals(first, second);
    }

    @Test
    @DisplayName("文件名、大小或摘要变化时生成不同 uploadId")
    void shouldGenerateDifferentUploadIdWhenFingerprintChanges() {
        String base = ReportFileClient.resumeUploadId("a.xlsx", 100L, "abcdef");

        assertNotEquals(base, ReportFileClient.resumeUploadId("b.xlsx", 100L, "abcdef"));
        assertNotEquals(base, ReportFileClient.resumeUploadId("a.xlsx", 101L, "abcdef"));
        assertNotEquals(base, ReportFileClient.resumeUploadId("a.xlsx", 100L, "abcdee"));
    }
}

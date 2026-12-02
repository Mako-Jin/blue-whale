package com.bluewhale.erp.analytics.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;

/**
 * 报表导出格式。
 *
 * <p>同时承载扩展名与 MIME 类型，下载代理时直接复用，避免控制器重复映射。</p>
 *
 * @author BlueWhale
 */
public enum ReportExportFormat {

    /** Excel（xlsx） */
    XLSX("xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),

    /** PDF */
    PDF("pdf", "application/pdf");

    private final String extension;

    private final String contentType;

    /**
     * 构造导出格式。
     *
     * @param extension   文件扩展名
     * @param contentType 文件 MIME 类型
     */
    ReportExportFormat(String extension, String contentType) {
        this.extension = extension;
        this.contentType = contentType;
    }

    /**
     * 文件扩展名（不含点）。
     *
     * @return 扩展名
     */
    public String getExtension() {
        return extension;
    }

    /**
     * 文件 MIME 类型。
     *
     * @return MIME 类型
     */
    public String getContentType() {
        return contentType;
    }

    /**
     * 解析导出格式，空值默认 {@code XLSX}。
     *
     * @param code 格式编码
     * @return 导出格式
     */
    public static ReportExportFormat from(String code) {
        if (code == null || code.isBlank()) {
            return XLSX;
        }
        try {
            return valueOf(code.trim().toUpperCase());
        } catch (IllegalArgumentException exception) {
            throw ErpErrorCode.exception(ErpErrorCode.ANALYTICS_INVALID, "导出格式仅支持 XLSX 或 PDF");
        }
    }
}

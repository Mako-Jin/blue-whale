package com.bluewhale.erp.analytics.application.port;

/**
 * 报表导出文件存储端口（whale-file 内网）。
 *
 * <p>导出文件不落库，上传后只保存 {@code fileId}；下载由本端口代理回读，
 * 避免前端直接访问文件服务。</p>
 *
 * @author BlueWhale
 */
public interface ReportFileStorePort {

    /**
     * 上传导出文件。
     *
     * @param content  文件字节流
     * @param fileName 文件名（含扩展名）
     * @param userId   发起人用户ID（用于文件归属，可为空）
     * @return whale-file 文件ID
     */
    Long upload(byte[] content, String fileName, Long userId);

    /**
     * 下载导出文件内容。
     *
     * @param fileId whale-file 文件ID
     * @return 文件字节流
     */
    byte[] download(Long fileId);

    /**
     * 删除导出文件（逻辑删除，由文件服务回收站保留期满后物理清理）。
     *
     * @param fileId whale-file 文件ID
     */
    void delete(Long fileId);
}

package com.bluewhale.bi.domain.integration;

/**
 * whale-file 内网文件端口。
 *
 * <p>导出只做「上传、按文件ID取回字节、到期删除」三件事：文件生命周期（回收站、保留期）
 * 主体由文件服务负责，BI 只在导出任务到期时主动删一次，避免任务记录与文件两头都留垃圾。</p>
 *
 * @author BlueWhale
 */
public interface BiFilePort {

    /**
     * 是否已配置文件服务地址（未配置时功能失败关闭）。
     *
     * @return 可用返回 {@code true}
     */
    boolean enabled();

    /**
     * 上传文件。
     *
     * @param content 文件内容
     * @param fileName 文件名
     * @param userId 归属用户ID
     * @return 文件ID
     */
    long upload(byte[] content, String fileName, Long userId);

    /**
     * 读取文件内容。
     *
     * @param fileId 文件ID
     * @return 文件字节
     */
    byte[] download(Long fileId);

    /**
     * 删除文件（保留期到期清理用）。
     *
     * @param fileId 文件ID
     */
    void delete(Long fileId);
}

package com.bluewhale.bi.domain.integration;

/**
 * whale-file 内网文件端口。
 *
 * <p>导出只做「上传 CSV」与「按文件ID取回字节」两件事：文件生命周期（回收站、保留期）
 * 由文件服务负责，BI 不重复实现。</p>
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
}

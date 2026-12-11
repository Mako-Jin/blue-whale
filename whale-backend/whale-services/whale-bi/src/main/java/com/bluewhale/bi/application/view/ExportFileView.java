package com.bluewhale.bi.application.view;

/**
 * 导出文件内容（下载接口响应体）。
 *
 * @param fileName 文件名
 * @param content CSV 字节
 * @author BlueWhale
 */
public record ExportFileView(String fileName, byte[] content) {
}

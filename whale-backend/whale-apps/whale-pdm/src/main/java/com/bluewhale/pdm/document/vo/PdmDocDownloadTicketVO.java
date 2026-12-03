package com.bluewhale.pdm.document.vo;

/**
 * 图文档下载票据视图
 *
 * @param ticket           短时票据
 * @param expiresInSeconds 有效期（秒）
 * @author BlueWhale
 */
public record PdmDocDownloadTicketVO(String ticket, long expiresInSeconds) {
}

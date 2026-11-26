package com.bluewhale.file.model.response;

import lombok.Data;

import java.io.Serializable;

/**
 * 单桶配额用量响应。
 *
 * @author BlueWhale
 */
@Data
public class FileBucketQuotaResponse implements Serializable {

    private static final long serialVersionUID = 1L;

    private String bucket;
    private Long usedBytes;
    private Long quotaBytes;
    private Long remainingBytes;
    private Boolean unlimited;
}

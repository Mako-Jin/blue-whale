package com.bluewhale.file.po.stat;

import lombok.Data;

/**
 * 按桶聚合字节数行（配额用量视图）。
 *
 * @author BlueWhale
 */
@Data
public class FileBucketBytesPo {

    /** 桶名称；历史数据允许为空 */
    private String bucket;

    /** 未删除行的字节合计（含版本行） */
    private Long bytes;
}

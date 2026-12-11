package com.bluewhale.bi.application.view;

import lombok.Data;

/**
 * BI 服务元信息视图。
 *
 * @author BlueWhale
 */
@Data
public class BiMetaView {

    /** 服务名 */
    private String service;

    /** 服务版本 */
    private String version;

    /** 数据源数量 */
    private long datasourceCount;

    /** 数据集数量 */
    private long datasetCount;
}

package com.bluewhale.farm.application.view;

import lombok.Data;

import java.util.List;
import java.util.Map;

/**
 * 玩家农场完整状态视图。
 *
 * @author BlueWhale
 */
@Data
public class FarmStateView {

    /** 服务端当前时间（epoch 毫秒） */
    private long serverTime;

    /** 服务端判定的季节 0–3 */
    private int season;

    /** 聚合版本号 */
    private long stateVersion;

    /** 32 块菜畦 */
    private List<PlotStateView> plots;

    /** 粮仓：作物编码 → 数量 */
    private Map<String, Integer> granary;

    /** 农事册：首次收获过的作物编码 */
    private List<String> album;

    /** 已启用作物目录 */
    private List<CropView> crops;
}

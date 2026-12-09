package com.bluewhale.farm.application.view;

import lombok.Data;

import java.util.List;

/**
 * 其他玩家农庄的只读围观视图。
 *
 * <p>只暴露场景渲染与后续互动所需信息：菜畦、季节与聚合版本号；
 * 粮仓与农事册属于主人私产，不在围观范围内。</p>
 *
 * @author BlueWhale
 */
@Data
public class PublicFarmStateView {

    /** 被围观玩家 ID */
    private Long playerId;

    /** 服务端当前时间（epoch 毫秒） */
    private long serverTime;

    /** 服务端判定的季节 0–3 */
    private int season;

    /** 对方农场聚合版本号（后续帮浇 / 偷菜的期望版本） */
    private long stateVersion;

    /** 32 块菜畦 */
    private List<PlotStateView> plots;

    /** 已启用作物目录 */
    private List<CropView> crops;
}

package com.bluewhale.farm.application.view;

import lombok.Data;

/**
 * 单块菜畦的状态视图。
 *
 * @author BlueWhale
 */
@Data
public class PlotStateView {

    /** 菜畦下标 0–31 */
    private int index;

    /** 作物编码；空地为 {@code null} */
    private String cropCode;

    /** 播种时间（epoch 毫秒） */
    private Long plantedAt;

    /** 浇水时间（epoch 毫秒） */
    private Long wateredAt;

    /** 是否已浇水 */
    private boolean watered;

    /** 本次种植累计被偷份数 */
    private int stolenAmount;

    /** 是否已有访客帮浇 */
    private boolean helpedWatered;

    /** 已累计生长毫秒 */
    private long growthMs;

    /** 所需总毫秒 */
    private long totalMs;

    /** 生长进度 0–1 */
    private double progress;

    /** 苗情阶段：empty / seed / sprout / ripe */
    private String stage;

    /** 是否因非当季停长 */
    private boolean paused;

    /** 是否成熟 */
    private boolean ripe;
}

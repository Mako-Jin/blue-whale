package com.bluewhale.farm.application.view;

import lombok.Data;

/**
 * 收获结果视图。
 *
 * @author BlueWhale
 */
@Data
public class HarvestResultView {

    /** 菜畦下标 */
    private int plotIndex;

    /** 作物编码 */
    private String cropCode;

    /** 收获数量 */
    private int amount;

    /** 是否首次收入农事册 */
    private boolean firstTime;

    /** 收获后的最新农场状态 */
    private FarmStateView state;
}

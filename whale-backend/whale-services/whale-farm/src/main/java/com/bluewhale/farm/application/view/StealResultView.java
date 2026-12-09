package com.bluewhale.farm.application.view;

import lombok.Data;

/**
 * 偷菜结果视图。
 *
 * @author BlueWhale
 */
@Data
public class StealResultView {

    /** 偷到的作物编码 */
    private String cropCode;

    /** 偷取份数 */
    private int amount;

    /** 偷取后被偷玩家农场的最新围观状态 */
    private PublicFarmStateView state;
}

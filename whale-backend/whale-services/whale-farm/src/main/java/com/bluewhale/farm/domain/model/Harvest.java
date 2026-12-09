package com.bluewhale.farm.domain.model;

import lombok.AllArgsConstructor;
import lombok.Data;

/**
 * 一次收获结果（领域事件载荷，本轮只随响应返回）。
 *
 * @author BlueWhale
 */
@Data
@AllArgsConstructor
public class Harvest {

    /** 菜畦下标 */
    private int plotIndex;

    /** 作物编码 */
    private String cropCode;

    /** 收获数量 */
    private int amount;

    /** 是否首次收入农事册 */
    private boolean firstTime;
}

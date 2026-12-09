package com.bluewhale.farm.application.view;

import lombok.Data;

/**
 * 可参观的邻居玩家。
 *
 * <p>农庄服务不持有用户昵称，先只返回玩家 ID；
 * 前端可显示「邻居 #1234」，后续接入用户资料再补昵称。</p>
 *
 * @author BlueWhale
 */
@Data
public class NeighborView {

    /** 邻居玩家 ID */
    private Long playerId;
}

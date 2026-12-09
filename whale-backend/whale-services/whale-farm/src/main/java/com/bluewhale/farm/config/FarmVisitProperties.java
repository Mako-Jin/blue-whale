package com.bluewhale.farm.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * 农庄联机互动的防滥用限额。
 *
 * <p>限额按访客维度每日统计：帮浇与偷菜各自独立计数，超出后直接拒绝，
 * 避免脚本刷接口把邻居的菜畦当成无成本资源。</p>
 *
 * @author BlueWhale
 */
@Data
@Component
@ConfigurationProperties(prefix = "whale.farm.visit")
public class FarmVisitProperties {

    /** 每访客每日偷菜上限 */
    private int stealDailyLimit = 20;

    /** 每访客每日帮浇上限 */
    private int helpWaterDailyLimit = 50;
}

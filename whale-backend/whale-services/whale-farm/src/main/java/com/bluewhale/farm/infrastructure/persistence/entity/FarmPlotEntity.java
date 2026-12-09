package com.bluewhale.farm.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDateTime;

/**
 * 菜畦实体，对应表 {@code fm_plot}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("fm_plot")
public class FarmPlotEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 用户 ID */
    private Long userId;

    /** 菜畦下标 0–31 */
    private Integer plotIndex;

    /** 作物编码 */
    private String cropCode;

    /** 播种时间 */
    private LocalDateTime plantedAt;

    /** 浇水时间 */
    private LocalDateTime wateredAt;

    /** 本次种植累计被偷份数 */
    private Integer stolenAmount;

    /** 最近偷取访客 ID */
    private Long stolenBy;

    /** 访客帮浇时间 */
    private LocalDateTime helpedWateredAt;

    /** 帮浇访客 ID */
    private Long helpedWateredBy;

    /** 已累计生长毫秒 */
    private Long growthMs;

    /** 上次推进生长时间 */
    private LocalDateTime lastGrowAt;

    /** 行版本号 */
    private Long version;
}

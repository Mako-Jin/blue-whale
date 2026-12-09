package com.bluewhale.farm.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 偷菜日志实体，对应表 {@code fm_steal_log}。
 *
 * <p>唯一键 {@code (tenant_id, owner_id, visitor_id, plot_index, planted_at)}
 * 限制同一访客对同一块地的同一次种植只能偷一次。</p>
 *
 * @author BlueWhale
 */
@Data
@TableName("fm_steal_log")
public class FarmStealLogEntity {

    /** 主键（雪花算法） */
    @TableId(type = IdType.ASSIGN_ID)
    private Long id;

    /** 被偷玩家 ID */
    private Long ownerId;

    /** 偷取访客 ID */
    private Long visitorId;

    /** 菜畦下标 0–31 */
    private Integer plotIndex;

    /** 作物编码 */
    private String cropCode;

    /** 偷取份数 */
    private Integer amount;

    /** 本次种植时间（唯一键组成） */
    private LocalDateTime plantedAt;

    /** 创建时间（库默认 CURRENT_TIMESTAMP） */
    private LocalDateTime createTime;
}

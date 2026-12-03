package com.bluewhale.map.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 地图服务调用方 IP 白名单，对应表 {@code map_access_setting}。
 *
 * <p>单行配置：{@code ip_whitelist} 每行一个 IP 或 CIDR，空表示不限制。</p>
 *
 * @author BlueWhale
 */
@Data
@TableName("map_access_setting")
public class MapAccessSetting {

    /** 主键ID（固定单行） */
    @TableId(type = IdType.ASSIGN_ID)
    private Long id;

    /** IP/CIDR 白名单，每行一个；空表示不限制 */
    private String ipWhitelist;

    /** 最后修改人用户ID */
    private Long updatedBy;

    /** 创建时间 */
    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createTime;

    /** 更新时间 */
    @TableField(fill = FieldFill.INSERT_UPDATE)
    private LocalDateTime updateTime;
}

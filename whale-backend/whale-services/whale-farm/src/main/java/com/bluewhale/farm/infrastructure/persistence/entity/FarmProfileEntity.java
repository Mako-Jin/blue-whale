package com.bluewhale.farm.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * 农场档案实体，对应表 {@code fm_profile}：粮仓、农事册与聚合版本。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("fm_profile")
public class FarmProfileEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 用户 ID */
    private Long userId;

    /** 粮仓 JSON */
    private String granaryJson;

    /** 农事册 JSON */
    private String albumJson;

    /** 聚合版本号 */
    private Long version;
}

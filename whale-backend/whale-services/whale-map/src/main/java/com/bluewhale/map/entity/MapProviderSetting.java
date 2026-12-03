package com.bluewhale.map.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 地图供应商接入配置，对应表 {@code map_provider_setting}。
 *
 * <p>平台级共享：没有 tenant_id，全租户共用一套 Key 与月度额度。Key 只存密文与脱敏串，
 * 解密密钥来自环境变量，不进数据库。</p>
 *
 * @author BlueWhale
 */
@Data
@TableName("map_provider_setting")
public class MapProviderSetting {

    /** 主键ID */
    @TableId(type = IdType.ASSIGN_ID)
    private Long id;

    /** 供应商名（amap/tencent） */
    private String provider;

    /** AES-GCM 加密后的 Key（Base64: iv||ciphertext） */
    private String apiKeyCipher;

    /** 脱敏 Key（页面回显用） */
    private String apiKeyMasked;

    /** 接口基址 */
    private String baseUrl;

    /** 月度配额上限（0 表示不限） */
    private Integer monthlyQuota;

    /** 状态：1 启用 / 0 停用 */
    private Integer status;

    /** 配置版本（每次保存 +1） */
    private Integer version;

    /** 最后修改人用户ID */
    private Long updatedBy;

    /** 创建时间 */
    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createTime;

    /** 更新时间 */
    @TableField(fill = FieldFill.INSERT_UPDATE)
    private LocalDateTime updateTime;
}

package com.bluewhale.bi.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.annotation.Version;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * BI 开放 API 应用实体，对应表 {@code bi_open_app}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("bi_open_app")
public class BiOpenAppPo extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 绑定租户ID */
    private Long tenantId;

    /** AppKey */
    private String appKey;

    /** 应用名称 */
    private String appName;

    /** AppSecret 密文 */
    private String secretCipher;

    /** 最大数据范围：TENANT / ALL */
    private String maxScope;

    /** 数据集白名单（逗号分隔） */
    private String datasetWhitelist;

    /** 限流（次/分钟） */
    private Integer rateLimit;

    /** 状态：1 启用 / 0 停用 */
    private Integer status;

    /** 说明 */
    private String description;

    /** 行版本号（乐观锁） */
    @Version
    private Long version;
}

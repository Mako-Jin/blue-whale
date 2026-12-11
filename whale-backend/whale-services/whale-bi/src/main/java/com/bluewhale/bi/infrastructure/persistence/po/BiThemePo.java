package com.bluewhale.bi.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.annotation.Version;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * BI 主题实体，对应表 {@code bi_theme}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("bi_theme")
public class BiThemePo extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 租户ID */
    private Long tenantId;

    /** 主题编码 */
    private String themeCode;

    /** 主题名称 */
    private String themeName;

    /** 主题 token JSON */
    private String tokensJson;

    /** 是否默认主题：1是/0否 */
    private Integer isDefault;

    /** 状态：1 启用 / 0 停用 */
    private Integer status;

    /** 说明 */
    private String description;

    /** 行版本号（乐观锁） */
    @Version
    private Long version;
}

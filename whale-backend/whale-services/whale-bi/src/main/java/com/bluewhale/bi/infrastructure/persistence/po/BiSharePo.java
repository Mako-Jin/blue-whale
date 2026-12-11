package com.bluewhale.bi.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.annotation.Version;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDateTime;

/**
 * BI 分享配置实体，对应表 {@code bi_share}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("bi_share")
public class BiSharePo extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 租户ID */
    private Long tenantId;

    /** 所属大屏ID */
    private Long dashboardId;

    /** 分享编码 */
    private String shareCode;

    /** 数据范围快照 */
    private String scopeJson;

    /** 是否允许匿名：1是/0否 */
    private Integer anonymous;

    /** 域名白名单（逗号分隔） */
    private String domainWhitelist;

    /** 过期时间 */
    private LocalDateTime expireAt;

    /** 状态：1 启用 / 0 已撤销 */
    private Integer status;

    /** 说明 */
    private String description;

    /** 行版本号（乐观锁） */
    @Version
    private Long version;
}

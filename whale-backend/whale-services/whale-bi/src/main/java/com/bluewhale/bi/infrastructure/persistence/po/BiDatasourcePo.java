package com.bluewhale.bi.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * BI 数据源实体，对应表 {@code bi_datasource}。
 *
 * <p>{@code passwordCipher} 只存 AES-256-GCM 密文，实体不提供任何明文入口。</p>
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("bi_datasource")
public class BiDatasourcePo extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 租户ID（平台级配置，由租户插件填充） */
    private Long tenantId;

    /** 数据源编码 */
    private String datasourceCode;

    /** 数据源名称 */
    private String datasourceName;

    /** 数据源类型 */
    private String type;

    /** SQL 方言 */
    private String dialect;

    /** 主机 */
    private String host;

    /** 端口 */
    private Integer port;

    /** 库名 */
    private String dbName;

    /** 只读账号 */
    private String username;

    /** 密码密文（只写不读） */
    private String passwordCipher;

    /** 连接池参数 */
    private String poolJson;

    /** 状态：1 启用 / 0 停用 */
    private Integer status;

    /** 说明 */
    private String description;
}

package com.bluewhale.bi.domain.model;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * BI 数据源（平台级配置）。
 *
 * <p>{@code passwordCipher} 只保存 AES-256-GCM 密文（{@code base64(iv):base64(ciphertext)}），
 * 明文密码只在本次连接内短暂存在，绝不进入视图与日志。</p>
 *
 * <p>字段命名与前端契约保持一致（{@code code} / {@code name} / {@code databaseName}），
 * 落库列名仍是 {@code datasource_code} / {@code datasource_name} / {@code db_name}。</p>
 *
 * @author BlueWhale
 */
@Data
public class BiDatasource {

    /** 主键 */
    private Long id;

    /** 数据源编码（租户内唯一） */
    private String code;

    /** 数据源名称 */
    private String name;

    /** 数据源类型：MYSQL */
    private String type;

    /** SQL 方言：MYSQL */
    private String dialect;

    /** 主机（必须在白名单内） */
    private String host;

    /** 端口 */
    private int port;

    /** 库名 */
    private String databaseName;

    /** 只读账号 */
    private String username;

    /** 密码密文（只写不读） */
    private String passwordCipher;

    /** 连接池参数（M0 仅留字段） */
    private String poolJson;

    /** 状态：1 启用 / 0 停用 */
    private int status;

    /** 说明 */
    private String description;

    /** 创建时间 */
    private LocalDateTime createTime;

    /** 更新时间 */
    private LocalDateTime updateTime;

    /**
     * 是否已保存密码。
     *
     * @return 密码密文非空时返回 {@code true}
     */
    public boolean hasPassword() {
        return passwordCipher != null && !passwordCipher.isBlank();
    }
}

package com.bluewhale.bi.application.view;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 数据源视图（与前端契约字段一致）。
 *
 * <p>密码只写不读：这里只有 {@code hasPassword}，绝不返回密文或明文。</p>
 *
 * @author BlueWhale
 */
@Data
public class DatasourceView {

    /** 主键 */
    private Long id;

    /** 数据源编码 */
    private String code;

    /** 数据源名称 */
    private String name;

    /** 数据源类型 */
    private String type;

    /** SQL 方言 */
    private String dialect;

    /** 主机 */
    private String host;

    /** 端口 */
    private int port;

    /** 库名 */
    private String databaseName;

    /** 只读账号 */
    private String username;

    /** 是否已保存密码 */
    private boolean hasPassword;

    /** 说明 */
    private String description;

    /** 状态：1 启用 / 0 停用 */
    private int status;

    /** 更新时间 */
    private LocalDateTime updateTime;
}

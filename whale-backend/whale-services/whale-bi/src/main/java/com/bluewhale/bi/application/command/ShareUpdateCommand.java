package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 分享配置编辑命令（行版本乐观锁）。
 *
 * @author BlueWhale
 */
@Data
public class ShareUpdateCommand {

    /** 数据范围快照 JSON */
    @Size(max = 4000, message = "数据范围快照最多 4000 个字符")
    private String scopeJson;

    /** 是否允许匿名嵌入 */
    private Boolean anonymous;

    /** 域名白名单（逗号分隔） */
    @Size(max = 1024, message = "域名白名单最多 1024 个字符")
    private String domainWhitelist;

    /** 过期时间（匿名嵌入必填） */
    private LocalDateTime expireAt;

    /** 说明 */
    @Size(max = 500, message = "说明最多 500 个字符")
    private String description;

    /** 读取时的行版本号 */
    @NotNull(message = "版本号不能为空")
    private Long version;
}

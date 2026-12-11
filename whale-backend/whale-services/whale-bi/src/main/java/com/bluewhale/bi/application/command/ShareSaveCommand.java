package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 分享配置新建命令。
 *
 * @author BlueWhale
 */
@Data
public class ShareSaveCommand {

    /** 大屏主键 */
    @NotNull(message = "大屏不能为空")
    private Long dashboardId;

    /** 分享编码（留空自动生成；填写时小写字母/数字/下划线） */
    @Pattern(regexp = "^$|^[a-z0-9_]{4,64}$", message = "分享编码须小写字母/数字/下划线，长度 4-64")
    private String shareCode;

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
}

package com.bluewhale.message.config;

import jakarta.validation.constraints.Min;
import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * 接收者语言解析配置。
 *
 * <p>异步链路没有请求上下文，{@code LocaleContextHolder} 取不到语言，只能按
 * 「请求显式指定 &gt; 用户 {@code ui.locale} &gt; 平台默认 {@code zh-CN}」解析。
 * 语言属于展示层属性：解析失败一律回落默认语言并记 WARN，不阻断投递。</p>
 *
 * @author BlueWhale
 */
@Getter
@Setter
@Component
@ConfigurationProperties(prefix = "whale.message.locale")
public class MessageLocaleProperties {

    /** 是否按用户配置解析接收者语言；关闭时一律按默认语言渲染 */
    private boolean enabled = true;

    /** auth 内网基地址（语言配置在 auth {@code sys_user_config}） */
    private String authBaseUrl = "http://127.0.0.1:8081";

    /** 单次批量解析的用户上限（与 auth 端点 {@code @Size(max=200)} 对齐） */
    @Min(1)
    private int batchSize = 200;
}

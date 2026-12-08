package com.bluewhale.im.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * IM 内容安全配置。
 *
 * <p>敏感词默认空列表（即不拦截），由部署方按需配置；命中即拒绝发送并返回统一文案，
 * 不回显命中的具体词，避免把词库内容泄露给调用方。</p>
 *
 * @author BlueWhale
 */
@Data
@Component
@ConfigurationProperties(prefix = "whale.im.security")
public class ImSecurityProperties {

    /** 是否启用敏感词校验 */
    private boolean sensitiveWordEnabled = true;

    /** 敏感词列表（大小写不敏感匹配） */
    private List<String> sensitiveWords = new ArrayList<>();
}

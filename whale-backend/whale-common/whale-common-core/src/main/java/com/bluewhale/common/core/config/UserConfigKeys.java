package com.bluewhale.common.core.config;

/**
 * 用户 / 租户配置键常量（auth 通用配置表 {@code sys_user_config} / {@code sys_tenant_config}）。
 *
 * <p>配置键由业务域按前缀认领，auth 只负责存取。集中定义常量，避免生产端与消费端
 * 各写一份字符串而在改键时静默失配。</p>
 *
 * @author BlueWhale
 */
public final class UserConfigKeys {

    /** 用户界面语言：值为 JSON（{@code "en-US"} 或 {@code {"locale":"en-US"}}） */
    public static final String UI_LOCALE = "ui.locale";

    /**
     * 私有构造器：常量类，禁止实例化
     */
    private UserConfigKeys() {
    }
}

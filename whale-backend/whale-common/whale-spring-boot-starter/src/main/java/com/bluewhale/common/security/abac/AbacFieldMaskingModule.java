package com.bluewhale.common.security.abac;

import tools.jackson.databind.module.SimpleModule;

/**
 * 数据字段脱敏 Jackson 模块（ABAC-M2）。
 *
 * <p>由 {@link AbacAutoConfiguration} 注册到 Spring MVC 使用的 JsonMapper，模块内只挂
 * {@link AbacFieldSerializerModifier}（不注册任何序列化器替换，非数据字段类型零影响）。</p>
 *
 * @author BlueWhale
 */
public class AbacFieldMaskingModule extends SimpleModule {

    /** 模块名（序列化异常定位用） */
    public static final String MODULE_NAME = "whale-abac-field-masking";

    /**
     * 构造字段脱敏模块
     *
     * @param decider 数据策略判定器
     */
    public AbacFieldMaskingModule(AbacDecider decider) {
        super(MODULE_NAME);
        setSerializerModifier(new AbacFieldSerializerModifier(decider));
    }
}

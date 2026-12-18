package com.bluewhale.auth.sdk.annotation;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * 数据字段注解（ABAC-M1）：声明数据对象内的字段级资源（敏感字段 / 脱敏策略元数据）。
 *
 * <p>标注在已用 {@link DataResource} 声明的类字段上，资源键为 {@code 父对象键:字段键}
 * （如 {@code data:crm:customer:taxNo}），父资源键指向对象资源键；扫描器把字段登记为
 * {@code sys_resource} 的 {@code FIELD} 类型资源，供权限树展示与 ABAC-M2 字段级脱敏/裁剪消费。</p>
 *
 * @author BlueWhale
 */
@Documented
@Target({ElementType.FIELD, ElementType.METHOD})
@Retention(RetentionPolicy.RUNTIME)
public @interface DataField {

    /**
     * 字段键（默认取 Java 字段名）
     *
     * @return 字段键；为空时扫描器取字段名
     */
    String key() default "";

    /**
     * 字段名称（用于资源注册表展示）
     *
     * @return 字段名称；为空时回退字段键
     */
    String name() default "";

    /**
     * 是否敏感字段（M2 字段级默认脱敏的依据）
     *
     * @return 敏感返回 {@code true}
     */
    boolean sensitive() default false;

    /**
     * 脱敏掩码（M2 字段级脱敏使用）
     *
     * @return 掩码文本，默认 {@code ***}
     */
    String mask() default "***";
}

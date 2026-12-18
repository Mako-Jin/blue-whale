package com.bluewhale.auth.sdk.annotation;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * 数据资源注解（ABAC-M1）：声明一个受数据策略保护的数据对象，或标注在服务方法上作为对象级判权（PEP）入口。
 *
 * <p><b>资源声明</b>（标在 DTO / 视图 / 实体类上）：{@code @DataResource(key = "data:crm:customer",
 * name = "客户档案", actions = {READ, UPDATE, EXPORT})}；类内字段可用 {@link DataField} 声明字段级资源，
 * 字段资源键为 {@code 对象键:字段键}，父资源键指向对象键。</p>
 *
 * <p><b>对象级判权</b>（标在服务方法上）：{@code @DataResource(key = "data:crm:customer", action = READ)}。
 * 服务方法切面读取本注解，按「资源键 + 动作 + 当前主体（用户/角色）」匹配 auth 下发的数据策略快照，
 * 命中 DENY 或无 ALLOW 时拒绝（默认拒绝）；策略引擎未启用时不拦截。</p>
 *
 * <p>资源键规范：数据对象 {@code data:{domain}:{object}}，字段 {@code data:{domain}:{object}:{field}}；
 * 简写 {@code {domain}:{object}} 时扫描器自动补 {@code data:} 前缀。</p>
 *
 * @author BlueWhale
 */
@Documented
@Target({ElementType.TYPE, ElementType.METHOD})
@Retention(RetentionPolicy.RUNTIME)
public @interface DataResource {

    /** 动作：读取 */
    String READ = "READ";
    /** 动作：更新 */
    String UPDATE = "UPDATE";
    /** 动作：导出 */
    String EXPORT = "EXPORT";
    /** 动作：删除 */
    String DELETE = "DELETE";

    /**
     * 数据资源键（如 {@code data:crm:customer}；简写 {@code crm:customer} 由扫描器补全前缀）
     *
     * @return 资源键
     */
    String key();

    /**
     * 资源名称（用于资源注册表展示）
     *
     * @return 资源名称；为空时回退类名/方法名
     */
    String name() default "";

    /**
     * 声明的受支持动作集合（资源声明场景使用）
     *
     * @return 动作列表，默认仅 READ
     */
    String[] actions() default {READ};

    /**
     * 方法级判权动作（标在服务方法上时使用）
     *
     * @return 动作，默认 READ
     */
    String action() default READ;

    /**
     * 行级策略预留的数据表名（ABAC-M3 使用，M1 仅登记）
     *
     * @return 表名；未声明时为空串
     */
    String tableName() default "";
}

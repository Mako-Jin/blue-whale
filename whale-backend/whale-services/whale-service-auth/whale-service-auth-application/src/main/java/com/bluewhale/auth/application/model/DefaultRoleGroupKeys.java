package com.bluewhale.auth.application.model;

import java.util.List;

/**
 * 租户默认角色组配置键。
 *
 * <p>两个入口分别配置，可指向同一个角色组，也可分别指向不同组；
 * 值为角色组 ID（字符串数字），空/0/组停用视为不绑定。</p>
 *
 * @author BlueWhale
 */
public final class DefaultRoleGroupKeys {

    /** 自助注册默认角色组 */
    public static final String REGISTER = "auth.register.default-role-group-id";

    /** 管理员添加用户默认角色组 */
    public static final String ADMIN_CREATE = "auth.user.default-role-group-id";

    /** 全部默认角色组配置键 */
    public static final List<String> ALL = List.of(REGISTER, ADMIN_CREATE);

    /**
     * 私有构造器：常量类禁止实例化
     */
    private DefaultRoleGroupKeys() {
    }
}

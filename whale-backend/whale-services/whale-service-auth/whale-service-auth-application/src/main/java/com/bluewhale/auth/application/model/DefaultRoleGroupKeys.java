package com.bluewhale.auth.application.model;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * 租户默认角色组配置键与配置值解析。
 *
 * <p>两个入口分别配置，可指向同一个角色组，也可分别指向不同组；每个入口支持
 * 一个或多个角色组，多个组用英文逗号分隔。值为角色组 ID（字符串数字），
 * 空/0/组停用视为不绑定；单值配置保持向后兼容。</p>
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

    /**
     * 解析默认角色组配置值中的角色组 ID 列表。
     *
     * <p>兼容历史单值配置；逗号分隔的多个 ID 按出现顺序去重。空白项、非数字项
     * 与非正数项直接忽略，避免脏配置阻断用户创建。</p>
     *
     * @param raw 配置原始值
     * @return 角色组 ID 列表；未配置或全部非法时返回空列表
     */
    public static List<Long> parseGroupIds(String raw) {
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        Set<Long> ids = new LinkedHashSet<>();
        for (String token : raw.split(",")) {
            String trimmed = token.trim();
            if (trimmed.isEmpty()) {
                continue;
            }
            try {
                long id = Long.parseLong(trimmed);
                if (id > 0) {
                    ids.add(id);
                }
            } catch (NumberFormatException ignored) {
                // 非法项跳过：默认角色配置是可选增强，不应影响注册/创建用户主流程
            }
        }
        return List.copyOf(ids);
    }
}

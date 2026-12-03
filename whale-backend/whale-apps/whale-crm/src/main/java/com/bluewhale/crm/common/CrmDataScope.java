package com.bluewhale.crm.common;

import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * CRM 数据范围（由 auth 内网 {@code /user/{id}/data-scope} 解析，或降级为本人）。
 *
 * <p>只表达「谁能在多大范围内看数据」，不承载业务角色判断：角色到范围的映射仍留在
 * {@link CrmActor}，因为 CRM 的 {@code crm_sales_manager} 等业务角色是 CRM 自己的口径，
 * auth 不认识也不该认识。</p>
 *
 * <p>部门集合按范围层级归一化，避免调用方拿到自相矛盾的材料：</p>
 * <ul>
 *   <li>{@link Level#ALL} / {@link Level#SELF} 一律不含部门；</li>
 *   <li>{@link Level#DEPT} 只含本人所属部门（auth 返回的是子树，此层级必须收窄）；</li>
 *   <li>{@link Level#DEPT_AND_CHILD} 含本部门与全部下级，且必定包含本人部门。</li>
 * </ul>
 *
 * @author BlueWhale
 */
public final class CrmDataScope {

    /** 数据范围层级，从宽到窄 */
    public enum Level {
        /** 全租户 */
        ALL,
        /** 本部门及全部下级 */
        DEPT_AND_CHILD,
        /** 仅本部门 */
        DEPT,
        /** 仅本人 */
        SELF
    }

    /** 用户 ID（可能为 null：匿名请求） */
    private final Long userId;

    /** 用户所属部门（可能为 null） */
    private final Long deptId;

    /** 可见部门 ID 集合（不可变） */
    private final Set<Long> deptIds;

    /** 范围层级 */
    private final Level level;

    /**
     * 私有构造器：统一经工厂方法归一化。
     *
     * @param userId 用户 ID
     * @param deptId 用户所属部门
     * @param deptIds 可见部门集合
     * @param level 范围层级
     */
    private CrmDataScope(Long userId, Long deptId, Set<Long> deptIds, Level level) {
        this.userId = userId;
        this.deptId = deptId;
        this.deptIds = Collections.unmodifiableSet(deptIds);
        this.level = level;
    }

    /**
     * 构造全量范围。
     *
     * @param userId 用户 ID，可为 null
     * @return 全量范围
     */
    public static CrmDataScope all(Long userId) {
        return new CrmDataScope(userId, null, new LinkedHashSet<>(), Level.ALL);
    }

    /**
     * 构造仅本人范围。
     *
     * @param userId 用户 ID，可为 null
     * @return 本人范围
     */
    public static CrmDataScope self(Long userId) {
        return new CrmDataScope(userId, null, new LinkedHashSet<>(), Level.SELF);
    }

    /**
     * 构造指定层级的数据范围（按层级归一化部门集合）。
     *
     * @param userId 用户 ID，可为 null
     * @param deptId 用户所属部门，可为 null
     * @param deptIds auth 返回的可见部门（本部门 + 下级），可为 null
     * @param level 范围层级，为 null 时按本人处理
     * @return 归一化后的数据范围
     */
    public static CrmDataScope of(Long userId, Long deptId, Collection<Long> deptIds, Level level) {
        Level effective = level == null ? Level.SELF : level;
        Set<Long> normalized = new LinkedHashSet<>();
        if (effective == Level.DEPT && deptId != null) {
            normalized.add(deptId);
        } else if (effective == Level.DEPT_AND_CHILD) {
            if (deptId != null) {
                normalized.add(deptId);
            }
            if (deptIds != null) {
                for (Long id : deptIds) {
                    if (id != null) {
                        normalized.add(id);
                    }
                }
            }
            // 没有部门归属时部门集合为空：语义退化为「仅本人」，而不是「不过滤」
            if (normalized.isEmpty()) {
                effective = Level.SELF;
            }
        }
        return new CrmDataScope(userId, deptId, normalized, effective);
    }

    /**
     * 查询用户 ID。
     *
     * @return 用户 ID，可能为 null
     */
    public Long getUserId() {
        return userId;
    }

    /**
     * 查询用户所属部门。
     *
     * @return 部门 ID，可能为 null
     */
    public Long getDeptId() {
        return deptId;
    }

    /**
     * 查询可见部门集合。
     *
     * @return 不可变部门集合；全量与本人范围为空集
     */
    public Set<Long> getDeptIds() {
        return deptIds;
    }

    /**
     * 查询范围层级。
     *
     * @return 层级
     */
    public Level getLevel() {
        return level;
    }

    /**
     * 是否全租户范围。
     *
     * @return 全量返回 true
     */
    public boolean all() {
        return level == Level.ALL;
    }

    /**
     * 是否包含指定部门。
     *
     * @param dept 部门 ID
     * @return 可见返回 true；部门为 null 或全量范围返回 false（全量请先判 {@link #all()}）
     */
    public boolean containsDept(Long dept) {
        return dept != null && deptIds.contains(dept);
    }
}

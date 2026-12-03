package com.bluewhale.crm.common.infrastructure.persistence;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.toolkit.support.SFunction;
import com.bluewhale.crm.common.CrmDataScope;

import java.util.Set;

/**
 * 数据范围查询条件装配器（MyBatis-Plus）。
 *
 * <p>七个上下文各有自己的仓储，但「按范围收口」的 SQL 语义必须完全一致，否则同一份
 * 数据范围在不同列表里会得到不同结果。因此条件拼装集中在此，各仓储只传列引用。</p>
 *
 * <p>拼装规则：</p>
 * <ul>
 *   <li>范围为空或 {@link CrmDataScope#all()}：不追加任何条件；</li>
 *   <li>可见部门为空（本人范围、或用户无部门归属）：只按负责人收口，
 *       匿名请求用 {@code -1} 保证查不到数据而不是放开全量；</li>
 *   <li>其余：{@code AND (owner_id = 本人 OR dept_id IN (可见部门))}。</li>
 * </ul>
 *
 * <p>整体加括号是关键：若不加，{@code status = ? AND owner = ? OR dept IN (...)} 会因
 * {@code AND} 优先于 {@code OR} 把其他部门的非目标状态数据一并放出来。</p>
 *
 * @author BlueWhale
 */
public final class CrmScopeQuery {

    /** 匿名请求的占位用户 ID：保证「仅本人」范围查不到任何数据 */
    private static final long ANONYMOUS_OWNER = -1L;

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private CrmScopeQuery() {
    }

    /**
     * 追加数据范围条件（负责人、处理人、归属部门三者取并集）。
     *
     * <p>工单这类「被指派即可见」的聚合不能只按负责人收口：处理人往往不是负责人，
     * 若忽略处理人，被指派的工程师会看不到自己的工单。部门集合为空时退化为
     * {@code (owner = 本人 OR assignee = 本人)}。</p>
     *
     * @param wrapper 查询包装器
     * @param scope 数据范围，可为 null（视为全量）
     * @param ownerColumn 负责人列
     * @param assigneeColumn 处理人列
     * @param deptColumn 归属部门列
     * @param <T> 实体类型
     */
    public static <T> void applyWithAssignee(LambdaQueryWrapper<T> wrapper, CrmDataScope scope,
                                             SFunction<T, Long> ownerColumn, SFunction<T, Long> assigneeColumn,
                                             SFunction<T, Long> deptColumn) {
        if (scope == null || scope.all()) {
            return;
        }
        long selfId = scope.getUserId() == null ? ANONYMOUS_OWNER : scope.getUserId();
        Set<Long> deptIds = scope.getDeptIds();
        wrapper.and(inner -> {
            inner.eq(ownerColumn, selfId).or().eq(assigneeColumn, selfId);
            if (!deptIds.isEmpty()) {
                inner.or().in(deptColumn, deptIds);
            }
        });
    }

    /**
     * 追加数据范围条件。
     *
     * @param wrapper 查询包装器
     * @param scope 数据范围，可为 null（视为全量）
     * @param ownerColumn 负责人列
     * @param deptColumn 归属部门列
     * @param <T> 实体类型
     */
    public static <T> void apply(LambdaQueryWrapper<T> wrapper, CrmDataScope scope,
                                 SFunction<T, Long> ownerColumn, SFunction<T, Long> deptColumn) {
        if (scope == null || scope.all()) {
            return;
        }
        Long selfId = scope.getUserId();
        Set<Long> deptIds = scope.getDeptIds();
        if (deptIds.isEmpty()) {
            wrapper.eq(ownerColumn, selfId == null ? ANONYMOUS_OWNER : selfId);
            return;
        }
        wrapper.and(inner -> {
            if (selfId != null) {
                inner.eq(ownerColumn, selfId).or();
            }
            inner.in(deptColumn, deptIds);
        });
    }
}

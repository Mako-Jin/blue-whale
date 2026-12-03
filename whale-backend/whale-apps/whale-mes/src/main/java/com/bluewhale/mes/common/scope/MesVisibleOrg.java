package com.bluewhale.mes.common.scope;

import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * 当前请求可见的 MES 组织范围（部门 → 车间 → 产线 / 工作中心 / 班组 展开后的 ID 集合）。
 *
 * <p>由 {@code MesDataScopeFilter} 在请求入口一次性算好并挂到请求属性，业务代码不再重复展开：
 * 部门到车间是配置关系，每次列表查询都去 Join 会把一次简单分页变成四次主数据查询。</p>
 *
 * <p>{@link #all()} 为 true 时各集合为空（无限制）；为 false 且集合为空表示「什么都看不到」，
 * 查询装配器会把空集合翻译成恒假条件，而不是省略条件。</p>
 *
 * @author BlueWhale
 */
public final class MesVisibleOrg {

    /** 是否全租户可见 */
    private final boolean all;

    /** 可见车间 */
    private final Set<Long> workshopIds;

    /** 可见产线 */
    private final Set<Long> lineIds;

    /** 可见工作中心 */
    private final Set<Long> workCenterIds;

    /** 可见班组 */
    private final Set<Long> teamIds;

    /**
     * 私有构造器：统一经工厂方法创建。
     *
     * @param all 是否全量
     * @param workshopIds 车间集合
     * @param lineIds 产线集合
     * @param workCenterIds 工作中心集合
     * @param teamIds 班组集合
     */
    private MesVisibleOrg(boolean all, Set<Long> workshopIds, Set<Long> lineIds,
                          Set<Long> workCenterIds, Set<Long> teamIds) {
        this.all = all;
        this.workshopIds = Collections.unmodifiableSet(workshopIds);
        this.lineIds = Collections.unmodifiableSet(lineIds);
        this.workCenterIds = Collections.unmodifiableSet(workCenterIds);
        this.teamIds = Collections.unmodifiableSet(teamIds);
    }

    /**
     * 构造全量范围。
     *
     * @return 全量范围
     */
    public static MesVisibleOrg all() {
        return new MesVisibleOrg(true, new LinkedHashSet<>(), new LinkedHashSet<>(),
                new LinkedHashSet<>(), new LinkedHashSet<>());
    }

    /**
     * 构造空范围（有身份但没有任何可见车间）。
     *
     * @return 空范围
     */
    public static MesVisibleOrg none() {
        return new MesVisibleOrg(false, new LinkedHashSet<>(), new LinkedHashSet<>(),
                new LinkedHashSet<>(), new LinkedHashSet<>());
    }

    /**
     * 构造指定集合的受限范围。
     *
     * @param workshopIds 可见车间
     * @param lineIds 可见产线
     * @param workCenterIds 可见工作中心
     * @param teamIds 可见班组
     * @return 受限范围
     */
    public static MesVisibleOrg of(Collection<Long> workshopIds, Collection<Long> lineIds,
                                   Collection<Long> workCenterIds, Collection<Long> teamIds) {
        return new MesVisibleOrg(false, copy(workshopIds), copy(lineIds),
                copy(workCenterIds), copy(teamIds));
    }

    /**
     * 复制为去空集合。
     *
     * @param source 源集合，可为 null
     * @return 新集合
     */
    private static Set<Long> copy(Collection<Long> source) {
        Set<Long> target = new LinkedHashSet<>();
        if (source != null) {
            for (Long id : source) {
                if (id != null) {
                    target.add(id);
                }
            }
        }
        return target;
    }

    /**
     * 是否全量可见。
     *
     * @return 全量返回 true
     */
    public boolean isAll() {
        return all;
    }

    /**
     * 可见车间集合。
     *
     * @return 不可变集合；全量范围为空集
     */
    public Set<Long> getWorkshopIds() {
        return workshopIds;
    }

    /**
     * 可见产线集合。
     *
     * @return 不可变集合；全量范围为空集
     */
    public Set<Long> getLineIds() {
        return lineIds;
    }

    /**
     * 可见工作中心集合。
     *
     * @return 不可变集合；全量范围为空集
     */
    public Set<Long> getWorkCenterIds() {
        return workCenterIds;
    }

    /**
     * 可见班组集合。
     *
     * @return 不可变集合；全量范围为空集
     */
    public Set<Long> getTeamIds() {
        return teamIds;
    }
}

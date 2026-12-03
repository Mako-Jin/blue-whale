package com.bluewhale.mes.common.scope;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.toolkit.support.SFunction;

import java.util.Collection;
import java.util.Set;

/**
 * 数据范围查询条件装配器（MyBatis-Plus）。
 *
 * <p>各上下文有自己的仓储，但「按范围收口」的 SQL 语义必须完全一致，
 * 否则同一份数据范围在任务列表与看板里会得到不同结果。因此条件拼装集中在此。</p>
 *
 * <p>三类收口方式：</p>
 * <ul>
 *   <li><strong>直接列</strong>：业务表自带车间/产线/工作中心/班组列（设备、线边库存、班组成员），
 *       直接 {@code col IN (可见集合)}；</li>
 *   <li><strong>任务子查询</strong>：报工、NCR、返工只存 {@code task_id} / {@code exec_task_id}，
 *       用 {@code IN (SELECT id FROM mes_dp_work_order_task WHERE work_center_id IN (...))} 收口；</li>
 *   <li><strong>设备 / 排程子查询</strong>：同理由设备台账与排程时段派生。</li>
 * </ul>
 *
 * <p>空集合翻译成恒假条件（{@code 1 = 0}）而不是省略条件：漏一条就是越权可见，
 * 而「查不到」是安全的失败方向。全量范围显式短路，不做任何追加。</p>
 *
 * <p>子查询里的 ID 全部来自数据库查询结果（{@link Long}），不拼接任何用户输入。</p>
 *
 * @author BlueWhale
 */
public final class MesScopeQuery {

    /** 工单任务表 */
    private static final String TASK_TABLE = "mes_dp_work_order_task";

    /** 设备台账表 */
    private static final String EQUIPMENT_TABLE = "mes_eq_equipment";

    /** 排程时段表 */
    private static final String SCHEDULE_SLOT_TABLE = "mes_dp_schedule_slot";

    /** 恒假条件 */
    private static final String ALWAYS_FALSE = "1 = 0";

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private MesScopeQuery() {
    }

    /**
     * 按车间收口。
     *
     * @param wrapper 查询包装器
     * @param org 可见组织，可为 null（视为不过滤）
     * @param column 车间列
     * @param <T> 实体类型
     */
    public static <T> void byWorkshop(LambdaQueryWrapper<T> wrapper, MesVisibleOrg org,
                                      SFunction<T, Long> column) {
        restrictByColumn(wrapper, org, org == null ? null : org.getWorkshopIds(), column);
    }

    /**
     * 按产线收口。
     *
     * @param wrapper 查询包装器
     * @param org 可见组织，可为 null（视为不过滤）
     * @param column 产线列
     * @param <T> 实体类型
     */
    public static <T> void byLine(LambdaQueryWrapper<T> wrapper, MesVisibleOrg org,
                                  SFunction<T, Long> column) {
        restrictByColumn(wrapper, org, org == null ? null : org.getLineIds(), column);
    }

    /**
     * 按工作中心收口。
     *
     * @param wrapper 查询包装器
     * @param org 可见组织，可为 null（视为不过滤）
     * @param column 工作中心列
     * @param <T> 实体类型
     */
    public static <T> void byWorkCenter(LambdaQueryWrapper<T> wrapper, MesVisibleOrg org,
                                        SFunction<T, Long> column) {
        restrictByColumn(wrapper, org, org == null ? null : org.getWorkCenterIds(), column);
    }

    /**
     * 按班组收口。
     *
     * @param wrapper 查询包装器
     * @param org 可见组织，可为 null（视为不过滤）
     * @param column 班组列
     * @param <T> 实体类型
     */
    public static <T> void byTeam(LambdaQueryWrapper<T> wrapper, MesVisibleOrg org,
                                  SFunction<T, Long> column) {
        restrictByColumn(wrapper, org, org == null ? null : org.getTeamIds(), column);
    }

    /**
     * 按任务收口（业务表只存任务 ID 时使用）。
     *
     * @param wrapper 查询包装器
     * @param org 可见组织，可为 null（视为不过滤）
     * @param column 任务 ID 列
     * @param <T> 实体类型
     */
    public static <T> void byTaskId(LambdaQueryWrapper<T> wrapper, MesVisibleOrg org,
                                    SFunction<T, Long> column) {
        if (org == null || org.isAll()) {
            return;
        }
        applyInSql(wrapper, column, taskSubquery("id", org.getWorkCenterIds()));
    }

    /**
     * 按工单收口（工单本身不属于某个车间，可见性由它拆出的任务决定）。
     *
     * <p>口径：只要工单有一个任务落在可见工作中心，工单就可见——工单是跨工序的计划对象，
     * 按「全部任务都可见」收口会让绝大多数工单从车间视角消失。</p>
     *
     * @param wrapper 查询包装器
     * @param org 可见组织，可为 null（视为不过滤）
     * @param column 工单 ID 列
     * @param <T> 实体类型
     */
    public static <T> void byWorkOrderId(LambdaQueryWrapper<T> wrapper, MesVisibleOrg org,
                                         SFunction<T, Long> column) {
        if (org == null || org.isAll()) {
            return;
        }
        applyInSql(wrapper, column, taskSubquery("work_order_id", org.getWorkCenterIds()));
    }

    /**
     * 按「任务或产线」收口（检验任务这类既可能挂在执行任务上、也可能只登记了产线的场景）。
     *
     * <p>两个条件取并集：任一命中即可见。列值为 {@code null} 时对应条件自然为假，
     * 因此不需要额外判空。</p>
     *
     * @param wrapper 查询包装器
     * @param org 可见组织，可为 null（视为不过滤）
     * @param taskColumn 任务 ID 列
     * @param lineColumn 产线 ID 列
     * @param <T> 实体类型
     */
    public static <T> void byTaskOrLine(LambdaQueryWrapper<T> wrapper, MesVisibleOrg org,
                                        SFunction<T, Long> taskColumn, SFunction<T, Long> lineColumn) {
        if (org == null || org.isAll()) {
            return;
        }
        Set<Long> workCenterIds = org.getWorkCenterIds();
        Set<Long> lineIds = org.getLineIds();
        if (workCenterIds.isEmpty() && lineIds.isEmpty()) {
            wrapper.apply(ALWAYS_FALSE);
            return;
        }
        wrapper.and(inner -> {
            if (!workCenterIds.isEmpty()) {
                inner.inSql(taskColumn, taskSubquery("id", workCenterIds));
            }
            if (!lineIds.isEmpty()) {
                if (!workCenterIds.isEmpty()) {
                    inner.or();
                }
                inner.in(lineColumn, lineIds);
            }
        });
    }

    /**
     * 按「工单或任务」收口（NCR / 返工单可能从报工或检验两条路进来）。
     *
     * <p>工单可见性本身由任务派生，因此没有可见工作中心时整条条件恒假——
     * 只登记了工单、没有任务线索的 NCR 在受限视角下不可见。</p>
     *
     * @param wrapper 查询包装器
     * @param org 可见组织，可为 null（视为不过滤）
     * @param workOrderColumn 工单 ID 列
     * @param taskColumn 任务 ID 列
     * @param <T> 实体类型
     */
    public static <T> void byWorkOrderOrTask(LambdaQueryWrapper<T> wrapper, MesVisibleOrg org,
                                             SFunction<T, Long> workOrderColumn, SFunction<T, Long> taskColumn) {
        if (org == null || org.isAll()) {
            return;
        }
        Set<Long> workCenterIds = org.getWorkCenterIds();
        if (workCenterIds.isEmpty()) {
            wrapper.apply(ALWAYS_FALSE);
            return;
        }
        wrapper.and(inner -> inner
                .inSql(workOrderColumn, taskSubquery("work_order_id", workCenterIds))
                .or()
                .inSql(taskColumn, taskSubquery("id", workCenterIds)));
    }

    /**
     * 按设备收口（设备状态、停机、保养、维修、OEE 只存设备 ID 时使用）。
     *
     * @param wrapper 查询包装器
     * @param org 可见组织，可为 null（视为不过滤）
     * @param column 设备 ID 列
     * @param <T> 实体类型
     */
    public static <T> void byEquipmentId(LambdaQueryWrapper<T> wrapper, MesVisibleOrg org,
                                         SFunction<T, Long> column) {
        if (org == null || org.isAll()) {
            return;
        }
        Set<Long> workshopIds = org.getWorkshopIds();
        String sql = workshopIds.isEmpty()
                ? ALWAYS_FALSE
                : "SELECT id FROM " + EQUIPMENT_TABLE + " WHERE deleted = 0 AND workshop_id IN ("
                + join(workshopIds) + ")";
        applyInSql(wrapper, column, sql);
    }

    /**
     * 按排程计划收口（计划本身无工作中心，由时段决定归属）。
     *
     * @param wrapper 查询包装器
     * @param org 可见组织，可为 null（视为不过滤）
     * @param column 计划 ID 列
     * @param <T> 实体类型
     */
    public static <T> void bySchedulePlanId(LambdaQueryWrapper<T> wrapper, MesVisibleOrg org,
                                            SFunction<T, Long> column) {
        if (org == null || org.isAll()) {
            return;
        }
        Set<Long> workCenterIds = org.getWorkCenterIds();
        String sql = workCenterIds.isEmpty()
                ? ALWAYS_FALSE
                : "SELECT plan_id FROM " + SCHEDULE_SLOT_TABLE
                + " WHERE deleted = 0 AND work_center_id IN ("
                + join(workCenterIds) + ")";
        applyInSql(wrapper, column, sql);
    }

    /**
     * 通用列收口：空集合恒假，非空集合 {@code IN}。
     *
     * @param wrapper 查询包装器
     * @param org 可见组织
     * @param ids 可见 ID 集合
     * @param column 列引用
     * @param <T> 实体类型
     */
    private static <T> void restrictByColumn(LambdaQueryWrapper<T> wrapper, MesVisibleOrg org,
                                             Collection<Long> ids, SFunction<T, Long> column) {
        if (org == null || org.isAll()) {
            return;
        }
        if (ids == null || ids.isEmpty()) {
            wrapper.apply(ALWAYS_FALSE);
            return;
        }
        wrapper.in(column, ids);
    }

    /**
     * 追加子查询条件。
     *
     * @param wrapper 查询包装器
     * @param column 列引用
     * @param sql 子查询 SQL
     * @param <T> 实体类型
     */
    private static <T> void applyInSql(LambdaQueryWrapper<T> wrapper, SFunction<T, Long> column, String sql) {
        if (ALWAYS_FALSE.equals(sql)) {
            wrapper.apply(ALWAYS_FALSE);
            return;
        }
        wrapper.inSql(column, sql);
    }

    /**
     * 构造任务子查询。
     *
     * @param selectColumn 子查询返回列
     * @param workCenterIds 可见工作中心
     * @return 子查询 SQL；工作中心为空时返回恒假条件
     */
    private static String taskSubquery(String selectColumn, Set<Long> workCenterIds) {
        if (workCenterIds.isEmpty()) {
            return ALWAYS_FALSE;
        }
        return "SELECT " + selectColumn + " FROM " + TASK_TABLE
                + " WHERE deleted = 0 AND work_center_id IN (" + join(workCenterIds) + ")";
    }

    /**
     * 拼接 ID 列表（仅 Long，已保证无注入面）。
     *
     * @param ids ID 集合
     * @return 逗号分隔的 ID 文本
     */
    private static String join(Collection<Long> ids) {
        StringBuilder builder = new StringBuilder(ids.size() * 8);
        boolean first = true;
        for (Long id : ids) {
            if (!first) {
                builder.append(',');
            }
            builder.append(id);
            first = false;
        }
        return builder.toString();
    }
}

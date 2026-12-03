package com.bluewhale.mes.common.scope;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import com.bluewhale.mes.dispatch.entity.MesWorkOrderTask;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 数据范围 SQL 装配测试。
 *
 * <p>守住两点：全量/无范围不追加任何条件；受限但集合为空时必须是恒假条件，
 * 不能因为「没有可见车间」而退化成不过滤。</p>
 *
 * @author BlueWhale
 */
class MesScopeQueryTest {

    @BeforeAll
    static void initTableInfo() {
        MybatisConfiguration configuration = new MybatisConfiguration();
        MapperBuilderAssistant assistant = new MapperBuilderAssistant(configuration, "");
        TableInfoHelper.initTableInfo(assistant, MesWorkOrderTask.class);
    }

    @Test
    @DisplayName("无范围与全量范围都不追加条件")
    void noScopeShouldNotAddCondition() {
        LambdaQueryWrapper<MesWorkOrderTask> withoutScope = new LambdaQueryWrapper<>();
        MesScopeQuery.byWorkCenter(withoutScope, null, MesWorkOrderTask::getWorkCenterId);
        assertTrue(withoutScope.getSqlSegment().isBlank());

        LambdaQueryWrapper<MesWorkOrderTask> allScope = new LambdaQueryWrapper<>();
        MesScopeQuery.byWorkCenter(allScope, MesVisibleOrg.all(), MesWorkOrderTask::getWorkCenterId);
        assertTrue(allScope.getSqlSegment().isBlank());
    }

    @Test
    @DisplayName("受限范围按工作中心列收口")
    void restrictedScopeShouldFilterByWorkCenter() {
        LambdaQueryWrapper<MesWorkOrderTask> wrapper = new LambdaQueryWrapper<>();
        MesScopeQuery.byWorkCenter(wrapper, org(Set.of(11L, 12L)), MesWorkOrderTask::getWorkCenterId);

        String sql = wrapper.getSqlSegment();
        assertTrue(sql.contains("work_center_id"));
        assertTrue(sql.contains("IN"));
    }

    @Test
    @DisplayName("受限范围但无可见工作中心时生成恒假条件")
    void restrictedWithoutWorkCenterShouldBeAlwaysFalse() {
        LambdaQueryWrapper<MesWorkOrderTask> wrapper = new LambdaQueryWrapper<>();
        MesScopeQuery.byWorkCenter(wrapper, MesVisibleOrg.none(), MesWorkOrderTask::getWorkCenterId);

        assertTrue(wrapper.getSqlSegment().contains("1 = 0"));
    }

    @Test
    @DisplayName("任务子查询按任务表收口，并排除逻辑删除行")
    void taskSubqueryShouldFilterTaskTable() {
        LambdaQueryWrapper<MesWorkOrderTask> wrapper = new LambdaQueryWrapper<>();
        MesScopeQuery.byTaskId(wrapper, org(Set.of(11L)), MesWorkOrderTask::getWorkOrderId);

        String sql = wrapper.getSqlSegment();
        assertTrue(sql.contains("SELECT id FROM mes_dp_work_order_task"));
        assertTrue(sql.contains("deleted = 0"));
        assertTrue(sql.contains("work_center_id IN (11)"));
        assertFalse(sql.contains("1 = 0"));
    }

    @Test
    @DisplayName("工单与任务取并集；无工作中心时恒假")
    void workOrderOrTaskShouldUnionOrFail() {
        LambdaQueryWrapper<MesWorkOrderTask> wrapper = new LambdaQueryWrapper<>();
        MesScopeQuery.byWorkOrderOrTask(wrapper, org(Set.of(11L)),
                MesWorkOrderTask::getWorkOrderId, MesWorkOrderTask::getId);
        String sql = wrapper.getSqlSegment();
        assertTrue(sql.contains("work_order_id IN (SELECT work_order_id FROM mes_dp_work_order_task"));
        assertTrue(sql.contains(" OR "));

        LambdaQueryWrapper<MesWorkOrderTask> none = new LambdaQueryWrapper<>();
        MesScopeQuery.byWorkOrderOrTask(none, MesVisibleOrg.none(),
                MesWorkOrderTask::getWorkOrderId, MesWorkOrderTask::getId);
        assertTrue(none.getSqlSegment().contains("1 = 0"));
    }

    @Test
    @DisplayName("任务或产线：只有产线可见时退化为产线条件")
    void taskOrLineShouldFallBackToLine() {
        LambdaQueryWrapper<MesWorkOrderTask> wrapper = new LambdaQueryWrapper<>();
        // 以 id 冒充任务列、work_order_id 冒充产线列，只为验证「无工作中心时不拼任务子查询」
        MesScopeQuery.byTaskOrLine(wrapper, org(Set.of(), Set.of(31L)),
                MesWorkOrderTask::getId, MesWorkOrderTask::getWorkOrderId);

        String sql = wrapper.getSqlSegment();
        assertTrue(sql.contains("work_order_id IN"));
        assertFalse(sql.contains("mes_dp_work_order_task"));
    }

    /**
     * 构造受限组织范围。
     *
     * @param workCenterIds 工作中心集合
     * @return 范围
     */
    private MesVisibleOrg org(Set<Long> workCenterIds) {
        return org(workCenterIds, Set.of());
    }

    /**
     * 构造受限组织范围。
     *
     * @param workCenterIds 工作中心集合
     * @param lineIds 产线集合
     * @return 范围
     */
    private MesVisibleOrg org(Set<Long> workCenterIds, Set<Long> lineIds) {
        return MesVisibleOrg.of(List.of(1L), lineIds, workCenterIds, List.of());
    }
}

package com.bluewhale.mes.dispatch.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.mes.dispatch.entity.MesWorkOrderTask;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Update;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 工单拆分任务 Mapper
 *
 * @author BlueWhale
 */
public interface MesWorkOrderTaskMapper extends BaseMapper<MesWorkOrderTask> {

    /**
     * 原子累加报工数量
     *
     * <p>报工是高频并发入口（同工序多人多终端扫码），「读-改-写 + 乐观锁」在并发下必然大面积报
     * 「任务已被其他用户修改」，所以这里用增量更新替代：数量在库内自增，不依赖读到的最新值，
     * 也不会因版本号过期而整单失败。</p>
     *
     * <p>两条业务约束下沉到 SQL 条件里，与更新同一条语句完成，避免先查后改的检查空档：
     * 任务状态必须仍可报工；累计报工不得超过已派工。返回 0 行即代表约束未通过或任务不存在。</p>
     *
     * @param taskId       任务 ID
     * @param reportedQty  本次报工数量
     * @param qualifiedQty 本次合格数量
     * @param defectQty    本次不良数量
     * @param now          更新时间
     * @return 影响行数；0 表示任务不可报工或累计数量将超派工
     */
    @Update("UPDATE mes_dp_work_order_task SET "
            + "reported_quantity = reported_quantity + #{reportedQty}, "
            + "qualified_quantity = qualified_quantity + #{qualifiedQty}, "
            + "defect_quantity = defect_quantity + #{defectQty}, "
            + "version = version + 1, update_time = #{now} "
            + "WHERE id = #{taskId} AND deleted = 0 "
            + "AND status IN ('IN_PROGRESS', 'PAUSED') "
            + "AND reported_quantity + #{reportedQty} <= dispatched_quantity")
    int accumulateReport(@Param("taskId") Long taskId,
                         @Param("reportedQty") BigDecimal reportedQty,
                         @Param("qualifiedQty") BigDecimal qualifiedQty,
                         @Param("defectQty") BigDecimal defectQty,
                         @Param("now") LocalDateTime now);
}

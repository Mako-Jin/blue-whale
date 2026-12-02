package com.bluewhale.erp.analytics.infrastructure.persistence.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.erp.analytics.infrastructure.persistence.entity.ReportNotifyTaskEntity;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Param;

/**
 * 报表计划通知任务 Mapper。
 *
 * @author BlueWhale
 */
public interface ReportNotifyTaskMapper extends BaseMapper<ReportNotifyTaskEntity> {

    /**
     * 物理删除通知任务（终态清理用）。
     *
     * @param id 主键
     * @return 影响行数
     */
    @Delete("DELETE FROM erp_bi_report_notify_task WHERE id = #{id}")
    int purgeById(@Param("id") Long id);
}

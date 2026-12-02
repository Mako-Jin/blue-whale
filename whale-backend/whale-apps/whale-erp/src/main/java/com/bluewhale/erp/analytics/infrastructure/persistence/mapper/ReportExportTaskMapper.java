package com.bluewhale.erp.analytics.infrastructure.persistence.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.erp.analytics.infrastructure.persistence.entity.ReportExportTaskEntity;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Param;

/**
 * 报表异步导出任务 Mapper。
 *
 * @author BlueWhale
 */
public interface ReportExportTaskMapper extends BaseMapper<ReportExportTaskEntity> {

    /**
     * 物理删除任务记录（过期清理专用，绕过逻辑删除）。
     *
     * @param id 主键
     * @return 影响行数
     */
    @Delete("DELETE FROM erp_bi_report_export_task WHERE id = #{id}")
    int purgeById(@Param("id") Long id);
}

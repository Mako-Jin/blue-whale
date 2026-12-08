package com.bluewhale.im.mapper;

import com.baomidou.mybatisplus.annotation.InterceptorIgnore;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.im.po.ImAgentRunPo;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 智能体运行记录 Mapper。
 *
 * @author BlueWhale
 */
public interface ImAgentRunMapper extends BaseMapper<ImAgentRunPo> {

    /**
     * 查询可归档的运行记录ID（跨租户只读）。
     *
     * @param cutoff 归档截止时间
     * @param limit  单批上限
     * @return 运行记录ID列表
     */
    @InterceptorIgnore(tenantLine = "true")
    @Select("SELECT id FROM im_agent_run WHERE create_time < #{cutoff} ORDER BY id LIMIT #{limit}")
    List<Long> selectArchivableIds(@Param("cutoff") LocalDateTime cutoff, @Param("limit") int limit);

    /**
     * 把一批运行记录复制到归档表。
     *
     * @param ids 运行记录ID列表
     * @return 实际写入行数
     */
    @InterceptorIgnore(tenantLine = "true")
    @Insert("<script>INSERT IGNORE INTO im_agent_run_archive SELECT * FROM im_agent_run WHERE id IN "
            + "<foreach collection='ids' item='id' open='(' separator=',' close=')'>#{id}</foreach></script>")
    int archiveByIds(@Param("ids") List<Long> ids);

    /**
     * 物理删除已归档的运行记录。
     *
     * @param ids 运行记录ID列表
     * @return 删除行数
     */
    @InterceptorIgnore(tenantLine = "true")
    @Delete("<script>DELETE FROM im_agent_run WHERE id IN "
            + "<foreach collection='ids' item='id' open='(' separator=',' close=')'>#{id}</foreach></script>")
    int deleteByIds(@Param("ids") List<Long> ids);
}

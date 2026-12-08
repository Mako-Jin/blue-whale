package com.bluewhale.im.mapper;

import com.baomidou.mybatisplus.annotation.InterceptorIgnore;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.im.po.ImMessagePo;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 消息 Mapper。
 *
 * @author BlueWhale
 */
public interface ImMessageMapper extends BaseMapper<ImMessagePo> {

    /**
     * 查询可归档的消息ID（跨租户只读）。
     *
     * <p>排除仍是会话 {@code last_message_id} 的消息：归档后历史拉不到，
     * 但会话列表的最后一条摘要必须还在。</p>
     *
     * @param cutoff 归档截止时间（早于该时间的消息可归档）
     * @param limit  单批上限
     * @return 消息ID列表
     */
    @InterceptorIgnore(tenantLine = "true")
    @Select("SELECT id FROM im_message WHERE create_time < #{cutoff} "
            + "AND id NOT IN (SELECT last_message_id FROM im_conversation WHERE last_message_id IS NOT NULL) "
            + "ORDER BY id LIMIT #{limit}")
    List<Long> selectArchivableIds(@Param("cutoff") LocalDateTime cutoff, @Param("limit") int limit);

    /**
     * 把一批消息复制到归档表；主键冲突（已归档但未删）时忽略。
     *
     * @param ids 消息ID列表
     * @return 实际写入行数
     */
    @InterceptorIgnore(tenantLine = "true")
    @Insert("<script>INSERT IGNORE INTO im_message_archive SELECT * FROM im_message WHERE id IN "
            + "<foreach collection='ids' item='id' open='(' separator=',' close=')'>#{id}</foreach></script>")
    int archiveByIds(@Param("ids") List<Long> ids);

    /**
     * 物理删除已归档的消息。
     *
     * @param ids 消息ID列表
     * @return 删除行数
     */
    @InterceptorIgnore(tenantLine = "true")
    @Delete("<script>DELETE FROM im_message WHERE id IN "
            + "<foreach collection='ids' item='id' open='(' separator=',' close=')'>#{id}</foreach></script>")
    int deleteByIds(@Param("ids") List<Long> ids);
}

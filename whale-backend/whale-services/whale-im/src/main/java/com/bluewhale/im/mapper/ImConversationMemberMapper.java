package com.bluewhale.im.mapper;

import com.baomidou.mybatisplus.annotation.InterceptorIgnore;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.im.po.ImConversationMemberPo;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;
import java.util.Map;

/**
 * 会话成员 Mapper。
 *
 * @author BlueWhale
 */
public interface ImConversationMemberMapper extends BaseMapper<ImConversationMemberPo> {

    /**
     * 物理删除成员记录（退群 / 被移出群聊）。
     *
     * <p>成员表唯一索引 {@code uk_conversation_user} 覆盖全部行（含逻辑删除行），
     * 若走逻辑删除会导致同一用户无法再次入群，故退群场景使用物理删除。</p>
     *
     * @param conversationId 会话ID
     * @param userId         用户ID
     * @return 删除行数
     */
    @Delete("DELETE FROM im_conversation_member WHERE conversation_id = #{conversationId} AND user_id = #{userId}")
    int deleteMember(@Param("conversationId") Long conversationId, @Param("userId") Long userId);

    /**
     * 巡检：已读游标越过会话最新序号的异常成员记录。
     *
     * <p>游标只应单调前进且不超过 {@code last_seq}；越界说明并发写或历史数据被污染，
     * 会让未读数算出负数（虽已兜底为 0，但数据本身仍是错的）。</p>
     *
     * @param limit 单次返回上限
     * @return 越界行（conversationId / tenantId / userId / lastReadSeq / lastSeq）
     */
    @InterceptorIgnore(tenantLine = "true")
    @Select("SELECT mem.conversation_id AS conversationId, mem.tenant_id AS tenantId, "
            + "mem.user_id AS userId, mem.last_read_seq AS lastReadSeq, c.last_seq AS lastSeq "
            + "FROM im_conversation_member mem "
            + "JOIN im_conversation c ON c.id = mem.conversation_id AND c.deleted = 0 "
            + "WHERE mem.deleted = 0 AND mem.last_read_seq > c.last_seq "
            + "LIMIT #{limit}")
    List<Map<String, Object>> selectCursorOverflow(@Param("limit") int limit);
}

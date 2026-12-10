package com.bluewhale.im.ws;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.im.po.ImConversationMemberPo;
import com.bluewhale.im.mapper.ImConversationMemberMapper;
import com.bluewhale.im.vo.MessageVO;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * 新消息 WS 广播器。
 *
 * <p>消息落库后按会话成员推送 {@code message.new} 帧；推送失败仅记录日志，
 * 数据库始终是唯一事实源，客户端可通过 {@code afterSeq} 补拉兜底。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ImMessageBroadcaster {

    private final ImConversationMemberMapper memberMapper;

    private final ImPushDispatcher dispatcher;

    /**
     * 向会话全部成员推送新消息。
     *
     * @param conversationId 会话ID
     * @param message        消息视图对象
     */
    public void broadcast(Long conversationId, MessageVO message) {
        try {
            List<ImConversationMemberPo> members = members(conversationId);
            if (members.isEmpty()) {
                return;
            }
            List<Long> memberIds = new ArrayList<>(members.size());
            for (ImConversationMemberPo member : members) {
                memberIds.add(member.getUserId());
            }
            dispatcher.send(memberIds, WsFrames.messageNew(message));
            broadcastUnreadAfterMessage(conversationId, message.getSeq(), members);
            log.debug("消息已推送: conversationId={}, seq={}, onlineMembers={}",
                    conversationId, message.getSeq(), memberIds.size());
        } catch (RuntimeException e) {
            log.warn("消息推送失败（已落库，不影响发送）: conversationId={}", conversationId, e);
        }
    }

    /**
     * 新消息落库后向非免打扰成员推送未读角标。
     *
     * <p>免打扰会话仍收 {@code message.new}（消息必须同步），但不推
     * {@code unread.changed}；数据库未读仍随 {@code lastReadSeq} 自然累加，
     * 用户打开会话后由已读上报收敛。</p>
     *
     * @param conversationId 会话ID
     * @param seq            新消息序号
     * @param members        会话成员
     */
    private void broadcastUnreadAfterMessage(Long conversationId, Long seq, List<ImConversationMemberPo> members) {
        if (seq == null) {
            return;
        }
        for (ImConversationMemberPo member : members) {
            if (Integer.valueOf(1).equals(member.getMuted())) {
                continue;
            }
            long readSeq = member.getLastReadSeq() == null ? 0L : member.getLastReadSeq();
            long unread = Math.max(0L, seq - readSeq);
            if (unread <= 0L) {
                continue;
            }
            dispatcher.send(member.getUserId(), WsFrames.unreadChanged(conversationId, unread));
        }
    }

    /**
     * 向会话全部成员推送任意帧（机器人流式帧等）。
     *
     * @param conversationId 会话ID
     * @param frame          待推送帧
     */
    public void broadcastFrame(Long conversationId, Map<String, Object> frame) {
        try {
            List<Long> memberIds = memberIds(conversationId);
            if (memberIds.isEmpty()) {
                return;
            }
            dispatcher.send(memberIds, frame);
        } catch (RuntimeException e) {
            log.warn("帧推送失败: conversationId={}, type={}", conversationId, frame.get("type"), e);
        }
    }

    /**
     * 向会话全部成员推送撤回通知。
     *
     * @param conversationId 会话ID
     * @param messageId      被撤回消息ID
     * @param seq            被撤回消息序号
     * @param operatorId     操作人ID
     */
    public void broadcastRecalled(Long conversationId, Long messageId, Long seq, Long operatorId) {
        try {
            List<Long> memberIds = memberIds(conversationId);
            if (memberIds.isEmpty()) {
                return;
            }
            dispatcher.send(memberIds, WsFrames.messageRecalled(conversationId, messageId, seq, operatorId));
            log.debug("撤回通知已推送: conversationId={}, messageId={}", conversationId, messageId);
        } catch (RuntimeException e) {
            log.warn("撤回通知推送失败（撤回已生效，客户端补拉可见）: conversationId={}", conversationId, e);
        }
    }

    /**
     * 向会话全部成员推送群成员变更通知。
     *
     * @param conversationId 会话ID
     * @param action         动作
     * @param userId         变更用户ID
     */
    public void broadcastMemberChanged(Long conversationId, String action, Long userId) {
        try {
            List<Long> memberIds = memberIds(conversationId);
            if (memberIds.isEmpty()) {
                return;
            }
            dispatcher.send(memberIds, WsFrames.memberChanged(conversationId, action, userId));
        } catch (RuntimeException e) {
            log.warn("成员变更通知推送失败: conversationId={}, action={}", conversationId, action, e);
        }
    }

    /**
     * 向单个用户推送未读数变更（多端同步，不广播给会话其他成员）。
     *
     * @param userId         目标用户ID
     * @param conversationId 会话ID
     * @param unread         该会话最新未读数
     */
    public void broadcastUnread(Long userId, Long conversationId, long unread) {
        if (userId == null) {
            return;
        }
        try {
            dispatcher.send(userId, WsFrames.unreadChanged(conversationId, unread));
        } catch (RuntimeException e) {
            log.warn("未读数推送失败（不影响已读落库）: conversationId={}, userId={}", conversationId, userId, e);
        }
    }

    /**
     * 查询会话成员用户ID。
     *
     * @param conversationId 会话ID
     * @return 成员用户ID列表
     */
    private List<Long> memberIds(Long conversationId) {
        List<ImConversationMemberPo> members = members(conversationId);
        List<Long> userIds = new ArrayList<>(members.size());
        for (ImConversationMemberPo member : members) {
            userIds.add(member.getUserId());
        }
        return userIds;
    }

    /**
     * 查询会话成员完整记录（含免打扰与已读游标）。
     *
     * @param conversationId 会话ID
     * @return 成员记录
     */
    private List<ImConversationMemberPo> members(Long conversationId) {
        LambdaQueryWrapper<ImConversationMemberPo> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(ImConversationMemberPo::getConversationId, conversationId);
        return memberMapper.selectList(wrapper);
    }
}

package com.bluewhale.im.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.im.config.ImRateLimitProperties;
import com.bluewhale.im.dto.CreateConversationRequest;
import com.bluewhale.im.po.ImConversationPo;
import com.bluewhale.im.po.ImConversationMemberPo;
import com.bluewhale.im.mapper.ImConversationMapper;
import com.bluewhale.im.mapper.ImConversationMemberMapper;
import com.bluewhale.im.support.ImReadReceiptReporter;
import com.bluewhale.im.support.ImRateLimiter;
import com.bluewhale.im.support.UserDirectoryClient;
import com.bluewhale.im.vo.ConversationVO;
import com.bluewhale.im.vo.MessageVO;
import com.bluewhale.im.ws.ImMessageBroadcaster;
import com.bluewhale.im.ws.WsFrames;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * 会话服务：创建（单聊/群聊）、我的会话列表、已读上报。
 *
 * <p>所有读写均以网关 {@code X-User-Id} 为隔离条件，非成员一律拒绝。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class ImConversationService {

    /** 会话类型：单聊 */
    public static final String TYPE_SINGLE = "SINGLE";

    /** 会话类型：群聊 */
    public static final String TYPE_GROUP = "GROUP";

    /** 成员类型：用户 */
    private static final String MEMBER_USER = "USER";

    /** 会话角色：群主 */
    private static final String ROLE_OWNER = "OWNER";

    /** 会话角色：管理员 */
    private static final String ROLE_ADMIN = "ADMIN";

    /** 会话角色：成员 */
    private static final String ROLE_MEMBER = "MEMBER";

    /** 群成员上限（含创建人） */
    private static final int MAX_MEMBERS = 200;

    /** 会话列表单次上限 */
    private static final int MAX_CONVERSATIONS = 200;

    /** 建群限流日窗口（毫秒） */
    private static final long DAY_MILLIS = 86_400_000L;

    /** 时间格式 */
    private static final DateTimeFormatter TIME_FORMAT = DateTimeFormatter.ISO_LOCAL_DATE_TIME;

    private final ImConversationMapper conversationMapper;

    private final ImConversationMemberMapper memberMapper;

    private final ImConversationGuard guard;

    private final ImMessageService messageService;

    private final ImMessageBroadcaster broadcaster;

    private final UserDirectoryClient userDirectoryClient;

    private final ImReadReceiptReporter readReceiptReporter;

    private final ImRateLimiter rateLimiter;

    private final ImRateLimitProperties rateLimitProperties;

    /**
     * 创建会话。
     *
     * <p>{@code SINGLE} 必须且只能指定 1 位对方；{@code GROUP} 必须填写标题，
     * 成员总数（含创建人）不超过 200。</p>
     *
     * @param userId  当前用户ID
     * @param request 创建请求
     * @return 新会话
     */
    @Transactional
    public ImConversationPo create(Long userId, CreateConversationRequest request) {
        String type = request.getType();
        List<Long> others = normalizeMembers(request.getMemberIds(), userId);
        if (TYPE_SINGLE.equals(type) && others.size() != 1) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.conversation.private-single-recipient", "单聊必须且只能指定 1 位对方");
        }
        if (!TYPE_SINGLE.equals(type)) {
            if (!StringUtils.hasText(request.getTitle())) {
                throw new BizException(ErrorCode.PARAM_ERROR, "im.conversation.group-title-required", "群聊必须填写标题");
            }
            if (others.size() > MAX_MEMBERS - 1) {
                throw new BizException(ErrorCode.PARAM_ERROR, "im.member.limit-exceeded", "群成员上限 200 人");
            }
            requireGroupCreateQuota(userId);
        }
        requireExistingUsers(others);
        String pairKey = TYPE_SINGLE.equals(type) ? singlePairKey(userId, others.get(0)) : null;
        if (pairKey != null) {
            ImConversationPo existing = findByPairKey(pairKey);
            if (existing != null) {
                return existing;
            }
        }
        ImConversationPo conversation = new ImConversationPo();
        conversation.setType(type);
        conversation.setTitle(TYPE_SINGLE.equals(type) ? null : request.getTitle().trim());
        conversation.setOwnerId(userId);
        conversation.setPairKey(pairKey);
        conversation.setLastSeq(0L);
        conversation.setLastActiveAt(LocalDateTime.now());
        try {
            conversationMapper.insert(conversation);
        } catch (DuplicateKeyException e) {
            // 并发重复创建：唯一索引兜底，返回先落库的会话
            ImConversationPo existing = pairKey == null ? null : findByPairKey(pairKey);
            if (existing == null) {
                throw e;
            }
            return existing;
        }
        addMember(conversation.getId(), userId, ROLE_OWNER);
        for (Long other : others) {
            addMember(conversation.getId(), other, ROLE_MEMBER);
        }
        return conversation;
    }

    /**
     * 转让群主（仅现任群主可操作，目标必须是群成员）。
     *
     * @param conversationId 会话ID
     * @param operatorId     操作人ID
     * @param targetUserId   新群主ID
     */
    @Transactional
    public void transfer(Long conversationId, Long operatorId, Long targetUserId) {
        ImConversationPo conversation = guard.requireMember(conversationId, operatorId);
        requireGroup(conversation);
        ImConversationMemberPo operator = guard.requireMemberRecord(conversationId, operatorId);
        if (operator == null || !ROLE_OWNER.equals(operator.getRole())) {
            throw new BizException(ErrorCode.FORBIDDEN, "im.conversation.transfer-owner-only", "仅群主可以转让群聊");
        }
        if (Objects.equals(operatorId, targetUserId)) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.conversation.transfer-to-self", "不能转让给自己");
        }
        ImConversationMemberPo target = guard.requireMemberRecord(conversationId, targetUserId);
        if (target == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "im.member.not-member", "该用户不是群成员");
        }
        LambdaUpdateWrapper<ImConversationPo> ownerWrapper = new LambdaUpdateWrapper<>();
        ownerWrapper.eq(ImConversationPo::getId, conversationId);
        ownerWrapper.set(ImConversationPo::getOwnerId, targetUserId);
        conversationMapper.update(null, ownerWrapper);
        updateRole(conversationId, operatorId, ROLE_MEMBER);
        updateRole(conversationId, targetUserId, ROLE_OWNER);
        broadcaster.broadcastMemberChanged(conversationId, "TRANSFER", targetUserId);
    }

    /**
     * 解散群聊（仅群主可操作，逻辑删除会话后成员不可再访问）。
     *
     * @param conversationId 会话ID
     * @param operatorId     操作人ID
     */
    @Transactional
    public void dissolve(Long conversationId, Long operatorId) {
        ImConversationPo conversation = guard.requireMember(conversationId, operatorId);
        requireGroup(conversation);
        ImConversationMemberPo operator = guard.requireMemberRecord(conversationId, operatorId);
        if (operator == null || !ROLE_OWNER.equals(operator.getRole())) {
            throw new BizException(ErrorCode.FORBIDDEN, "im.conversation.dissolve-owner-only", "仅群主可以解散群聊");
        }
        broadcaster.broadcastMemberChanged(conversationId, "DISSOLVED", operatorId);
        conversationMapper.deleteById(conversationId);
    }

    /**
     * 更新会话个人设置（置顶 / 免打扰）。
     *
     * <p>设置属于用户维度，不广播给会话其他成员；客户端以接口返回或本地状态为准。</p>
     *
     * @param conversationId 会话ID
     * @param userId         当前用户ID
     * @param pinned         是否置顶（可空表示不修改）
     * @param muted          是否免打扰（可空表示不修改）
     */
    @Transactional
    public void updateSettings(Long conversationId, Long userId, Boolean pinned, Boolean muted) {
        if (pinned == null && muted == null) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.conversation.settings-empty",
                    "置顶/免打扰至少需要设置一项");
        }
        guard.requireMember(conversationId, userId);
        LambdaUpdateWrapper<ImConversationMemberPo> wrapper = memberWrapper(conversationId, userId);
        if (pinned != null) {
            wrapper.set(ImConversationMemberPo::getPinned, pinned ? 1 : 0);
        }
        if (muted != null) {
            wrapper.set(ImConversationMemberPo::getMuted, muted ? 1 : 0);
        }
        memberMapper.update(null, wrapper);
    }

    /**
     * 保存会话草稿（跨端同步，空串表示清除）。
     *
     * @param conversationId 会话ID
     * @param userId         当前用户ID
     * @param draft          草稿文本
     */
    @Transactional
    public void updateDraft(Long conversationId, Long userId, String draft) {
        guard.requireMember(conversationId, userId);
        LambdaUpdateWrapper<ImConversationMemberPo> wrapper = memberWrapper(conversationId, userId);
        wrapper.set(ImConversationMemberPo::getDraft, StringUtils.hasText(draft) ? draft : null);
        memberMapper.update(null, wrapper);
    }

    /**
     * 更新群公告（群主 / 管理员，空串表示清除）。
     *
     * @param conversationId 会话ID
     * @param operatorId     操作人ID
     * @param announcement   公告内容
     */
    @Transactional
    public void updateAnnouncement(Long conversationId, Long operatorId, String announcement) {
        ImConversationPo conversation = guard.requireMember(conversationId, operatorId);
        requireGroup(conversation);
        requireManager(conversationId, operatorId);
        LambdaUpdateWrapper<ImConversationPo> wrapper = new LambdaUpdateWrapper<>();
        wrapper.eq(ImConversationPo::getId, conversationId);
        wrapper.set(ImConversationPo::getAnnouncement, StringUtils.hasText(announcement) ? announcement : null);
        conversationMapper.update(null, wrapper);
        broadcaster.broadcastFrame(conversationId, WsFrames.conversationUpdated(conversationId, "ANNOUNCEMENT"));
    }

    /**
     * 更新群资料（群主 / 管理员；字段为空表示不修改，空串表示清除）。
     *
     * @param conversationId 会话ID
     * @param operatorId     操作人ID
     * @param avatarFileId   群头像文件ID
     * @param description    群简介
     */
    @Transactional
    public void updateProfile(Long conversationId, Long operatorId, String avatarFileId, String description) {
        if (avatarFileId == null && description == null) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.conversation.profile-empty",
                    "群头像/群简介至少需要设置一项");
        }
        ImConversationPo conversation = guard.requireMember(conversationId, operatorId);
        requireGroup(conversation);
        requireManager(conversationId, operatorId);
        LambdaUpdateWrapper<ImConversationPo> wrapper = new LambdaUpdateWrapper<>();
        wrapper.eq(ImConversationPo::getId, conversationId);
        if (avatarFileId != null) {
            wrapper.set(ImConversationPo::getAvatarFileId, StringUtils.hasText(avatarFileId) ? avatarFileId : null);
        }
        if (description != null) {
            wrapper.set(ImConversationPo::getDescription, StringUtils.hasText(description) ? description : null);
        }
        conversationMapper.update(null, wrapper);
        broadcaster.broadcastFrame(conversationId, WsFrames.conversationUpdated(conversationId, "PROFILE"));
    }

    /**
     * 我的会话列表（置顶优先，其次按最后活跃时间倒序，含未读数与最后一条消息摘要）。
     *
     * @param userId 当前用户ID
     * @return 会话列表
     */
    public List<ConversationVO> list(Long userId) {
        LambdaQueryWrapper<ImConversationMemberPo> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(ImConversationMemberPo::getUserId, userId);
        wrapper.orderByDesc(ImConversationMemberPo::getId);
        wrapper.last("LIMIT " + MAX_CONVERSATIONS);
        List<ImConversationMemberPo> members = memberMapper.selectList(wrapper);
        if (members.isEmpty()) {
            return List.of();
        }
        List<Long> conversationIds = new ArrayList<>(members.size());
        for (ImConversationMemberPo member : members) {
            conversationIds.add(member.getConversationId());
        }
        Map<Long, ImConversationPo> conversationById = new HashMap<>(conversationIds.size());
        for (ImConversationPo conversation : conversationMapper.selectBatchIds(conversationIds)) {
            conversationById.put(conversation.getId(), conversation);
        }
        Set<Long> lastMessageIds = new LinkedHashSet<>();
        for (ImConversationPo conversation : conversationById.values()) {
            if (conversation.getLastMessageId() != null) {
                lastMessageIds.add(conversation.getLastMessageId());
            }
        }
        Map<Long, MessageVO> summaries = messageService.summaries(lastMessageIds);
        List<ConversationVO> result = new ArrayList<>(members.size());
        for (ImConversationMemberPo member : members) {
            ImConversationPo conversation = conversationById.get(member.getConversationId());
            if (conversation == null) {
                continue;
            }
            long unread = Math.max(0L, nvl(conversation.getLastSeq()) - nvl(member.getLastReadSeq()));
            result.add(toVo(conversation, member, unread, summaries.get(conversation.getLastMessageId())));
        }
        /* 置顶优先，其次按最后活跃时间倒序 */
        result.sort((left, right) -> {
            int pinnedCompare = Boolean.compare(Boolean.TRUE.equals(right.getPinned()),
                    Boolean.TRUE.equals(left.getPinned()));
            if (pinnedCompare != 0) {
                return pinnedCompare;
            }
            return Comparator.nullsLast(Comparator.<String>reverseOrder())
                    .compare(left.getLastActiveAt(), right.getLastActiveAt());
        });
        return result;
    }

    /**
     * 已读上报：游标收敛到 {@code [0, lastSeq]} 且只前进不后退。
     *
     * @param conversationId 会话ID
     * @param userId         当前用户ID
     * @param seq            客户端已读到的最大序号
     */
    public void markRead(Long conversationId, Long userId, long seq) {
        ImConversationPo conversation = guard.requireMember(conversationId, userId);
        long lastSeq = nvl(conversation.getLastSeq());
        long target = Math.min(Math.max(seq, 0L), lastSeq);
        if (target <= 0L) {
            return;
        }
        ImConversationMemberPo member = guard.requireMemberRecord(conversationId, userId);
        long previousRead = member == null ? 0L : nvl(member.getLastReadSeq());
        LambdaUpdateWrapper<ImConversationMemberPo> wrapper = new LambdaUpdateWrapper<>();
        wrapper.eq(ImConversationMemberPo::getConversationId, conversationId);
        wrapper.eq(ImConversationMemberPo::getUserId, userId);
        wrapper.lt(ImConversationMemberPo::getLastReadSeq, target);
        wrapper.set(ImConversationMemberPo::getLastReadSeq, target);
        memberMapper.update(null, wrapper);
        // 游标前进时把本次实际读到的通知回执交给后台补传（游标不前进则不重复上报）；
        // 补传在独立有界线程执行，查询与上报都不占用本次请求线程
        if (target > previousRead) {
            readReceiptReporter.reportAfterRead(conversationId, previousRead, target);
        }
        broadcaster.broadcastUnread(userId, conversationId, remainingUnread(conversationId, userId, lastSeq));
    }

    /**
     * 已读落库后计算该会话的真实未读数（以成员表游标为准，避免客户端上报滞后造成误报）。
     *
     * @param conversationId 会话ID
     * @param userId         用户ID
     * @param lastSeq        会话最新序号
     * @return 未读数（不小于 0）
     */
    private long remainingUnread(Long conversationId, Long userId, long lastSeq) {
        ImConversationMemberPo member = guard.requireMemberRecord(conversationId, userId);
        long readSeq = member == null ? 0L : nvl(member.getLastReadSeq());
        return Math.max(0L, lastSeq - readSeq);
    }

    /**
     * 创建会话并直接装配视图对象（避免 controller 依赖实体，T-18）。
     *
     * @param userId  当前用户ID
     * @param request 创建请求
     * @return 会话视图
     */
    public ConversationVO createVo(Long userId, CreateConversationRequest request) {
        return toVo(create(userId, request), 0L, null);
    }

    /**
     * 会话实体转视图对象（创建返回与列表复用）。
     *
     * @param conversation 会话实体
     * @param unread       未读数
     * @param lastMessage  最后一条消息摘要
     * @return 视图对象
     */
    public static ConversationVO toVo(ImConversationPo conversation, long unread, MessageVO lastMessage) {
        return toVo(conversation, null, unread, lastMessage);
    }

    /**
     * 会话实体转视图对象（会话列表复用，附带当前成员的个性化设置）。
     *
     * @param conversation 会话实体
     * @param member       当前成员记录（可空）
     * @param unread       未读数
     * @param lastMessage  最后一条消息摘要
     * @return 视图对象
     */
    public static ConversationVO toVo(ImConversationPo conversation, ImConversationMemberPo member, long unread,
                                      MessageVO lastMessage) {
        return ConversationVO.builder()
                .id(String.valueOf(conversation.getId()))
                .type(conversation.getType())
                .title(conversation.getTitle())
                .ownerId(conversation.getOwnerId() == null ? null : String.valueOf(conversation.getOwnerId()))
                .lastSeq(conversation.getLastSeq())
                .unread(unread)
                .lastActiveAt(format(conversation.getLastActiveAt()))
                .lastMessage(lastMessage)
                .pinned(member != null && Integer.valueOf(1).equals(member.getPinned()))
                .muted(member != null && Integer.valueOf(1).equals(member.getMuted()))
                .draft(member == null ? null : member.getDraft())
                .announcement(conversation.getAnnouncement())
                .avatarFileId(conversation.getAvatarFileId())
                .description(conversation.getDescription())
                .build();
    }

    /**
     * 按幂等键查询会话。
     *
     * @param pairKey 幂等键
     * @return 会话；不存在返回 {@code null}
     */
    private ImConversationPo findByPairKey(String pairKey) {
        LambdaQueryWrapper<ImConversationPo> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(ImConversationPo::getPairKey, pairKey);
        wrapper.last("LIMIT 1");
        return conversationMapper.selectOne(wrapper);
    }

    /**
     * 单聊幂等键（用户ID升序，保证双方口径一致）。
     *
     * @param left  用户A
     * @param right 用户B
     * @return 幂等键
     */
    private static String singlePairKey(Long left, Long right) {
        long min = Math.min(left, right);
        long max = Math.max(left, right);
        return "S:" + min + ":" + max;
    }

    /**
     * 建群配额：单用户每天最多创建配置数量的群聊。
     *
     * @param userId 当前用户ID
     */
    private void requireGroupCreateQuota(long userId) {
        long day = System.currentTimeMillis() / DAY_MILLIS;
        boolean allowed = rateLimiter.tryAcquire("group-create", String.valueOf(userId),
                String.valueOf(day), rateLimitProperties.getGroupCreatePerDay(), Duration.ofDays(1));
        if (!allowed) {
            throw new BizException(ErrorCode.LOCK_ACQUIRE_FAILED,
                    "im.conversation.create-too-frequent", "建群过于频繁，请稍后再试");
        }
    }

    /**
     * 校验会话为群聊。
     *
     * @param conversation 会话
     */
    private static void requireGroup(ImConversationPo conversation) {
        if (!TYPE_GROUP.equals(conversation.getType())) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.conversation.group-only", "仅群聊支持该操作");
        }
    }

    /**
     * 校验操作人为群主或管理员。
     *
     * @param conversationId 会话ID
     * @param operatorId     操作人ID
     * @return 操作人成员记录
     */
    private ImConversationMemberPo requireManager(Long conversationId, Long operatorId) {
        ImConversationMemberPo operator = guard.requireMemberRecord(conversationId, operatorId);
        if (operator == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "im.conversation.not-accessible", "会话不存在或无权访问");
        }
        if (!ROLE_OWNER.equals(operator.getRole()) && !ROLE_ADMIN.equals(operator.getRole())) {
            throw new BizException(ErrorCode.FORBIDDEN, "im.member.permission-denied", "仅群主或管理员可执行该操作");
        }
        return operator;
    }

    /**
     * 构造「当前会话 + 当前用户」的成员更新条件。
     *
     * @param conversationId 会话ID
     * @param userId         当前用户ID
     * @return 更新条件
     */
    private static LambdaUpdateWrapper<ImConversationMemberPo> memberWrapper(Long conversationId, Long userId) {
        LambdaUpdateWrapper<ImConversationMemberPo> wrapper = new LambdaUpdateWrapper<>();
        wrapper.eq(ImConversationMemberPo::getConversationId, conversationId);
        wrapper.eq(ImConversationMemberPo::getUserId, userId);
        return wrapper;
    }

    /**
     * 校验成员用户真实存在且启用。
     *
     * <p>用户目录不可用（校验关闭 / 无实例 / 调用失败）时跳过校验，避免 IM 主流程被
     * 认证服务的瞬时故障阻断；仅在拿到结果时拒绝不存在或已停用的用户。</p>
     *
     * @param userIds 待校验用户ID
     */
    private void requireExistingUsers(List<Long> userIds) {
        if (userIds.isEmpty()) {
            return;
        }
        List<Long> missing = userDirectoryClient.missingUserIds(userIds);
        if (!missing.isEmpty()) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.member.users-missing",
                    "以下用户不存在或已停用: " + missing, missing);
        }
    }

    /**
     * 更新成员角色。
     *
     * @param conversationId 会话ID
     * @param userId         成员用户ID
     * @param role           新角色
     */
    private void updateRole(Long conversationId, Long userId, String role) {
        LambdaUpdateWrapper<ImConversationMemberPo> wrapper = new LambdaUpdateWrapper<>();
        wrapper.eq(ImConversationMemberPo::getConversationId, conversationId);
        wrapper.eq(ImConversationMemberPo::getUserId, userId);
        wrapper.set(ImConversationMemberPo::getRole, role);
        memberMapper.update(null, wrapper);
    }

    /**
     * 归一化成员ID：去空、去重、排除创建人。
     *
     * @param memberIds 原始成员ID
     * @param ownerId   创建人ID
     * @return 去重后的成员ID
     */
    private static List<Long> normalizeMembers(List<Long> memberIds, Long ownerId) {
        Set<Long> unique = new LinkedHashSet<>();
        for (Long memberId : memberIds) {
            if (memberId != null && !Objects.equals(memberId, ownerId)) {
                unique.add(memberId);
            }
        }
        return new ArrayList<>(unique);
    }

    /**
     * 写入会话成员。
     *
     * @param conversationId 会话ID
     * @param userId         成员用户ID
     * @param role           会话角色
     */
    private void addMember(Long conversationId, Long userId, String role) {
        ImConversationMemberPo member = new ImConversationMemberPo();
        member.setConversationId(conversationId);
        member.setUserId(userId);
        member.setMemberType(MEMBER_USER);
        member.setRole(role);
        member.setLastReadSeq(0L);
        member.setJoinTime(LocalDateTime.now());
        memberMapper.insert(member);
    }

    /**
     * 空值转 0。
     *
     * @param value 原值
     * @return 非空值
     */
    private static long nvl(Long value) {
        return value == null ? 0L : value;
    }

    /**
     * 格式化时间。
     *
     * @param time 时间
     * @return ISO-8601 字符串；空值返回 {@code null}
     */
    private static String format(LocalDateTime time) {
        return time == null ? null : time.format(TIME_FORMAT);
    }
}

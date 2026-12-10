package com.bluewhale.im.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.im.config.ImBotsProperties;
import com.bluewhale.im.po.ImAgentBindingPo;
import com.bluewhale.im.po.ImConversationPo;
import com.bluewhale.im.po.ImConversationMemberPo;
import com.bluewhale.im.mapper.ImAgentBindingMapper;
import com.bluewhale.im.mapper.ImConversationMapper;
import com.bluewhale.im.mapper.ImConversationMemberMapper;
import com.bluewhale.im.vo.ConversationVO;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 机器人会话服务：初始化并返回「当前用户 × 指定机器人」的 {@code BOT} 会话。
 *
 * <p>机器人账号不落 {@code bluewhale_auth}：以配置项 {@code whale.im.bots[].user-id} 作为
 * 逻辑用户ID，会话成员与消息发送者均以该ID + {@code member_type/sender_type=BOT} 标识。
 * 绑定关系写入 {@code im_agent_binding}，供调用 {@code whale-agent} 时定位机器人与智能体场景。</p>
 *
 * <p>重复调用为幂等：已存在则由 pair_key 定位并返回；缺失的绑定/成员会自动补齐。</p>
 *
 * @author BlueWhale
 */
@Service
public class ImBotService {

    /** 会话类型：机器人会话 */
    public static final String TYPE_BOT = "BOT";

    /** 会话类型：群聊 */
    private static final String TYPE_GROUP = "GROUP";

    /** 会话角色：群主 */
    private static final String ROLE_OWNER = "OWNER";

    /** 会话角色：管理员 */
    private static final String ROLE_ADMIN = "ADMIN";

    /** 成员类型：用户 */
    private static final String MEMBER_USER = "USER";

    /** 成员类型：机器人 */
    private static final String MEMBER_BOT = "BOT";

    /** 会话角色：成员 */
    private static final String ROLE_MEMBER = "MEMBER";

    /** 绑定启用 */
    private static final int BINDING_ENABLED = 1;

    /** 默认机器人标识 */
    private static final String DEFAULT_BOT_ID = "default";

    /** 内置默认机器人展示名 */
    private static final String DEFAULT_BOT_NAME = "蓝鲸助手";

    /** 内置默认机器人逻辑用户ID */
    private static final Long DEFAULT_BOT_USER_ID = 900000000000000001L;

    /** 内置默认智能体场景 */
    private static final String DEFAULT_BOT_SCENARIO = "DEFAULT";

    private final ImConversationMapper conversationMapper;

    private final ImConversationMemberMapper memberMapper;

    private final ImAgentBindingMapper bindingMapper;

    private final ImConversationGuard guard;

    private final ImBotsProperties botsProperties;

    /** 并发首建恢复读事务模板：REQUIRES_NEW + READ_COMMITTED，跳出外层 REPEATABLE READ 快照 */
    private final TransactionTemplate recoveryReadTemplate;

    /**
     * 构造机器人会话服务。
     *
     * @param conversationMapper 会话 Mapper
     * @param memberMapper       成员 Mapper
     * @param bindingMapper      绑定 Mapper
     * @param guard              会话成员校验
     * @param transactionManager 事务管理器（并发首建恢复读用）
     * @param botsProperties     机器人配置
     */
    public ImBotService(ImConversationMapper conversationMapper, ImConversationMemberMapper memberMapper,
                        ImAgentBindingMapper bindingMapper, ImConversationGuard guard,
                        PlatformTransactionManager transactionManager, ImBotsProperties botsProperties) {
        this.conversationMapper = conversationMapper;
        this.memberMapper = memberMapper;
        this.bindingMapper = bindingMapper;
        this.guard = guard;
        this.botsProperties = botsProperties;
        this.recoveryReadTemplate = new TransactionTemplate(transactionManager);
        this.recoveryReadTemplate.setPropagationBehavior(
                org.springframework.transaction.TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.recoveryReadTemplate.setIsolationLevel(
                org.springframework.transaction.TransactionDefinition.ISOLATION_READ_COMMITTED);
    }

    /**
     * 获取或初始化当前用户的默认机器人会话。
     *
     * @param userId 当前用户ID
     * @return 机器人会话（含未读数）
     */
    @Transactional
    public ConversationVO openDefault(Long userId) {
        return openBot(userId, null);
    }

    /**
     * 获取或初始化当前用户与指定机器人的会话。
     *
     * @param userId 当前用户ID
     * @param botId  机器人标识；为空表示默认机器人
     * @return 机器人会话（含未读数）
     */
    @Transactional
    public ConversationVO openBot(Long userId, String botId) {
        ImBotsProperties.Bot bot = resolveBot(botId);
        ImConversationPo conversation = findExisting(userId, bot);
        if (conversation == null) {
            try {
                conversation = createConversation(userId, bot);
            } catch (DuplicateKeyException e) {
                // 并发首建：pair_key 唯一索引兜底，返回先落库的会话。
                // 恢复读须在 REQUIRES_NEW + READ_COMMITTED 新事务中执行——外层事务
                // （REPEATABLE READ）的快照已在首次 findExisting 建立，同事务重读
                // 看不到并发事务已提交的行，会误判为 null 而重复抛出。
                conversation = recoveryReadTemplate.execute(status -> {
                    ImConversationPo found = findExisting(userId, bot);
                    if (found != null) {
                        ensureMember(found.getId(), userId, MEMBER_USER, ROLE_OWNER);
                        ensureBinding(found.getId(), bot);
                    }
                    return found;
                });
                if (conversation == null) {
                    throw e;
                }
            }
        } else {
            ensureMember(conversation.getId(), userId, MEMBER_USER, ROLE_OWNER);
            ensureBinding(conversation.getId(), bot);
        }
        ImConversationMemberPo member = memberMapper.selectOne(memberWrapper(conversation.getId(), userId));
        long lastReadSeq = member == null || member.getLastReadSeq() == null ? 0L : member.getLastReadSeq();
        long lastSeq = conversation.getLastSeq() == null ? 0L : conversation.getLastSeq();
        return ImConversationService.toVo(conversation, Math.max(0L, lastSeq - lastReadSeq), null);
    }

    /**
     * 启用或停用群聊机器人（群主 / 管理员）。
     *
     * <p>停用后群内 {@code @机器人} 不再触发；启用时自动补齐机器人成员与绑定。</p>
     *
     * @param conversationId 群聊会话ID
     * @param operatorId     操作人ID
     * @param enabled        是否启用
     */
    @Transactional
    public void setGroupBotEnabled(Long conversationId, Long operatorId, boolean enabled) {
        ImConversationPo conversation = guard.requireMember(conversationId, operatorId);
        if (!TYPE_GROUP.equals(conversation.getType())) {
            throw new BizException(ErrorCode.PARAM_ERROR, "im.bot.group-only", "仅群聊支持机器人开关");
        }
        ImConversationMemberPo operator = guard.requireMemberRecord(conversationId, operatorId);
        if (operator == null || (!ROLE_OWNER.equals(operator.getRole()) && !ROLE_ADMIN.equals(operator.getRole()))) {
            throw new BizException(ErrorCode.FORBIDDEN, "im.bot.permission-denied", "仅群主或管理员可管理机器人");
        }
        ImAgentBindingPo binding = findBinding(conversationId, botUserId());
        if (binding == null) {
            binding = ensureGroupBinding(conversationId);
        }
        if (binding == null) {
            throw new BizException(ErrorCode.SYSTEM_ERROR, "im.bot.binding-init-failed", "机器人绑定初始化失败");
        }
        LambdaUpdateWrapper<ImAgentBindingPo> wrapper = new LambdaUpdateWrapper<>();
        wrapper.eq(ImAgentBindingPo::getId, binding.getId());
        wrapper.set(ImAgentBindingPo::getEnabled, enabled ? BINDING_ENABLED : 0);
        bindingMapper.update(null, wrapper);
    }

    /**
     * 默认机器人逻辑用户ID（供消息发送与群内 @ 识别）。
     *
     * @return 机器人用户ID
     */
    public Long botUserId() {
        return botUserId(resolveBot(null));
    }

    /**
     * 默认机器人展示名（群内 {@code @} 触发识别用）。
     *
     * @return 机器人展示名
     */
    public String botName() {
        return botName(resolveBot(null));
    }

    /**
     * 指定机器人逻辑用户ID。
     *
     * @param botId 机器人标识
     * @return 机器人用户ID
     */
    public Long botUserId(String botId) {
        return botUserId(resolveBot(botId));
    }

    /**
     * 指定机器人展示名。
     *
     * @param botId 机器人标识
     * @return 机器人展示名
     */
    public String botName(String botId) {
        return botName(resolveBot(botId));
    }

    /**
     * 按会话定位绑定中的机器人用户ID（多机器人场景下回复须用会话自己的机器人）。
     *
     * @param conversationId 会话ID
     * @return 机器人用户ID；无绑定时回落默认机器人
     */
    public Long botUserIdOf(Long conversationId) {
        LambdaQueryWrapper<ImAgentBindingPo> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(ImAgentBindingPo::getConversationId, conversationId);
        wrapper.orderByAsc(ImAgentBindingPo::getId);
        wrapper.last("LIMIT 1");
        ImAgentBindingPo binding = bindingMapper.selectOne(wrapper);
        return binding == null || binding.getBotUserId() == null ? botUserId() : binding.getBotUserId();
    }

    /**
     * 群聊启用机器人：补齐机器人成员与绑定关系（幂等自愈）。
     *
     * <p>群内首次 {@code @} 机器人时调用；若该群已被显式停用（{@code enabled=0}），
     * 不重复启用，由调用方按启用位判定是否触发。</p>
     *
     * @param conversationId 群聊会话ID
     * @return 绑定关系；查询不到返回 {@code null}
     */
    @Transactional
    public ImAgentBindingPo ensureGroupBinding(Long conversationId) {
        ImBotsProperties.Bot bot = resolveBot(null);
        ensureMember(conversationId, botUserId(bot), MEMBER_BOT, ROLE_MEMBER);
        ensureBinding(conversationId, bot);
        LambdaQueryWrapper<ImAgentBindingPo> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(ImAgentBindingPo::getConversationId, conversationId);
        wrapper.eq(ImAgentBindingPo::getBotUserId, botUserId(bot));
        wrapper.last("LIMIT 1");
        return bindingMapper.selectOne(wrapper);
    }

    /**
     * 按 {@code botId} 定位机器人配置。
     *
     * @param botId 机器人标识；为空表示默认机器人
     * @return 机器人配置
     */
    private ImBotsProperties.Bot resolveBot(String botId) {
        List<ImBotsProperties.Bot> bots = botsProperties.getBots();
        boolean defaultRequested = !StringUtils.hasText(botId) || DEFAULT_BOT_ID.equals(botId);
        if (bots != null) {
            for (ImBotsProperties.Bot bot : bots) {
                if (bot == null) {
                    continue;
                }
                if (defaultRequested || botId.equals(botId(bot))) {
                    return bot;
                }
            }
        }
        if (defaultRequested) {
            return builtinDefaultBot();
        }
        throw new BizException(ErrorCode.NOT_FOUND, "im.bot.not-found", "机器人不存在");
    }

    /**
     * 构造内置默认机器人（配置缺失时的兜底）。
     *
     * @return 默认机器人配置
     */
    private static ImBotsProperties.Bot builtinDefaultBot() {
        ImBotsProperties.Bot bot = new ImBotsProperties.Bot();
        bot.setId(DEFAULT_BOT_ID);
        bot.setName(DEFAULT_BOT_NAME);
        bot.setUserId(DEFAULT_BOT_USER_ID);
        bot.setScenario(DEFAULT_BOT_SCENARIO);
        return bot;
    }

    /**
     * 读取机器人标识（配置缺省时回落 default）。
     *
     * @param bot 机器人配置
     * @return 机器人标识
     */
    private static String botId(ImBotsProperties.Bot bot) {
        return StringUtils.hasText(bot.getId()) ? bot.getId() : DEFAULT_BOT_ID;
    }

    /**
     * 读取机器人展示名（配置缺省时回落后备名）。
     *
     * @param bot 机器人配置
     * @return 机器人展示名
     */
    private static String botName(ImBotsProperties.Bot bot) {
        return StringUtils.hasText(bot.getName()) ? bot.getName() : DEFAULT_BOT_NAME;
    }

    /**
     * 读取机器人逻辑用户ID（配置缺省时回落后备ID）。
     *
     * @param bot 机器人配置
     * @return 机器人逻辑用户ID
     */
    private static Long botUserId(ImBotsProperties.Bot bot) {
        return bot.getUserId() == null ? DEFAULT_BOT_USER_ID : bot.getUserId();
    }

    /**
     * 读取机器人智能体场景（配置缺省时回落后备场景）。
     *
     * @param bot 机器人配置
     * @return 智能体场景
     */
    private static String scenario(ImBotsProperties.Bot bot) {
        return StringUtils.hasText(bot.getScenario()) ? bot.getScenario() : DEFAULT_BOT_SCENARIO;
    }

    /**
     * 计算会话幂等键：默认机器人沿用历史 {@code B:userId}，其他机器人带机器人标识。
     *
     * @param bot    机器人配置
     * @param userId 当前用户ID
     * @return pair_key
     */
    private static String pairKey(ImBotsProperties.Bot bot, Long userId) {
        String id = botId(bot);
        return DEFAULT_BOT_ID.equals(id) ? "B:" + userId : "B:" + id + ":" + userId;
    }

    /**
     * 定位当前用户与指定机器人既有的会话。
     *
     * @param userId 当前用户ID
     * @param bot    机器人配置
     * @return 会话实体；不存在返回 {@code null}
     */
    private ImConversationPo findExisting(Long userId, ImBotsProperties.Bot bot) {
        LambdaQueryWrapper<ImConversationPo> byPairKey = new LambdaQueryWrapper<>();
        byPairKey.eq(ImConversationPo::getPairKey, pairKey(bot, userId));
        byPairKey.last("LIMIT 1");
        ImConversationPo existing = conversationMapper.selectOne(byPairKey);
        if (existing != null || !DEFAULT_BOT_ID.equals(botId(bot))) {
            return existing;
        }
        LambdaQueryWrapper<ImConversationPo> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(ImConversationPo::getType, TYPE_BOT);
        wrapper.eq(ImConversationPo::getOwnerId, userId);
        wrapper.orderByAsc(ImConversationPo::getId);
        wrapper.last("LIMIT 1");
        return conversationMapper.selectOne(wrapper);
    }

    /**
     * 创建机器人会话：会话 + 用户成员 + 机器人成员 + 绑定。
     *
     * @param userId 当前用户ID
     * @param bot    机器人配置
     * @return 新建会话
     */
    private ImConversationPo createConversation(Long userId, ImBotsProperties.Bot bot) {
        ImConversationPo conversation = new ImConversationPo();
        conversation.setType(TYPE_BOT);
        conversation.setTitle(botName(bot));
        conversation.setOwnerId(userId);
        conversation.setPairKey(pairKey(bot, userId));
        conversation.setLastSeq(0L);
        conversation.setLastActiveAt(LocalDateTime.now());
        conversationMapper.insert(conversation);
        ensureMember(conversation.getId(), userId, MEMBER_USER, ROLE_OWNER);
        ensureMember(conversation.getId(), botUserId(bot), MEMBER_BOT, ROLE_MEMBER);
        ensureBinding(conversation.getId(), bot);
        return conversation;
    }

    /**
     * 补齐会话成员（已存在则跳过）。
     *
     * @param conversationId 会话ID
     * @param userId         成员用户ID
     * @param memberType     成员类型
     * @param role           会话角色
     */
    private void ensureMember(Long conversationId, Long userId, String memberType, String role) {
        if (memberMapper.selectCount(memberWrapper(conversationId, userId)) > 0) {
            return;
        }
        ImConversationMemberPo member = new ImConversationMemberPo();
        member.setConversationId(conversationId);
        member.setUserId(userId);
        member.setMemberType(memberType);
        member.setRole(role);
        member.setLastReadSeq(0L);
        member.setJoinTime(LocalDateTime.now());
        memberMapper.insert(member);
    }

    /**
     * 补齐会话与机器人的绑定关系（已存在则跳过）。
     *
     * @param conversationId 会话ID
     * @param bot            机器人配置
     */
    private void ensureBinding(Long conversationId, ImBotsProperties.Bot bot) {
        LambdaQueryWrapper<ImAgentBindingPo> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(ImAgentBindingPo::getConversationId, conversationId);
        wrapper.eq(ImAgentBindingPo::getBotUserId, botUserId(bot));
        if (bindingMapper.selectCount(wrapper) > 0) {
            return;
        }
        ImAgentBindingPo binding = new ImAgentBindingPo();
        binding.setConversationId(conversationId);
        binding.setBotUserId(botUserId(bot));
        binding.setAgentScenario(scenario(bot));
        binding.setEnabled(BINDING_ENABLED);
        bindingMapper.insert(binding);
    }

    /**
     * 查询会话的机器人绑定。
     *
     * @param conversationId 会话ID
     * @param botUserId      机器人用户ID
     * @return 绑定；不存在返回 {@code null}
     */
    private ImAgentBindingPo findBinding(Long conversationId, Long botUserId) {
        LambdaQueryWrapper<ImAgentBindingPo> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(ImAgentBindingPo::getConversationId, conversationId);
        wrapper.eq(ImAgentBindingPo::getBotUserId, botUserId);
        wrapper.last("LIMIT 1");
        return bindingMapper.selectOne(wrapper);
    }

    /**
     * 构造成员查询条件。
     *
     * @param conversationId 会话ID
     * @param userId         用户ID
     * @return 查询条件
     */
    private static LambdaQueryWrapper<ImConversationMemberPo> memberWrapper(Long conversationId, Long userId) {
        LambdaQueryWrapper<ImConversationMemberPo> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(ImConversationMemberPo::getConversationId, conversationId);
        wrapper.eq(ImConversationMemberPo::getUserId, userId);
        return wrapper;
    }
}

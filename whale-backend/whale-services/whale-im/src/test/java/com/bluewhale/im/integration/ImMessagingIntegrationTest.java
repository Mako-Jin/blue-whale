package com.bluewhale.im.integration;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.im.dto.CreateConversationRequest;
import com.bluewhale.im.dto.SendMessageRequest;
import com.bluewhale.im.mapper.ImConversationMapper;
import com.bluewhale.im.mapper.ImConversationMemberMapper;
import com.bluewhale.im.mapper.ImMessageMapper;
import com.bluewhale.im.po.ImConversationMemberPo;
import com.bluewhale.im.po.ImConversationPo;
import com.bluewhale.im.po.ImMessagePo;
import com.bluewhale.im.service.ImConversationService;
import com.bluewhale.im.service.ImMessageService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cloud.client.discovery.DiscoveryClient;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mysql.MySQLContainer;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * IM 发送与已读集成测试：真 MySQL 容器 + 真 Flyway。
 *
 * <p>覆盖数据库层才成立的三条不变量：{@code clientMsgId} 幂等只落一条、
 * 撤回时限以落库时间为准、已读游标收敛到 {@code [0, lastSeq]} 且只前进不后退。</p>
 *
 * <p>Redis 不单独起容器：序号分配与限流都按「Redis 不可用则降级」实现，
 * 本用例恰好同时回归了这条降级路径。本机无 Docker 时由
 * {@code disabledWithoutDocker=true} 自动跳过。</p>
 *
 * @author BlueWhale
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE, properties = {
        "spring.cloud.nacos.discovery.enabled=false",
        "spring.cloud.nacos.discovery.register-enabled=false",
        "spring.cloud.nacos.config.enabled=false",
        "spring.cloud.nacos.config.import-check.enabled=false",
        "spring.cloud.service-registry.auto-registration.enabled=false",
        "whale.i18n.enabled=false",
        "whale.im.member.validation-enabled=false",
        "whale.im.message.receipt-enabled=false",
        "whale.im.ws.relay-enabled=false",
        "logging.level.com.bluewhale=warn"
})
@Testcontainers(disabledWithoutDocker = true)
class ImMessagingIntegrationTest {

    /** 测试租户 */
    private static final long TENANT_ID = 1L;

    /** 创建人/发送人 */
    private static final long USER_ID = 10L;

    /** 群内另一成员 */
    private static final long OTHER_USER_ID = 11L;

    @Container
    static final MySQLContainer MYSQL = new MySQLContainer("mysql:8.4")
            .withDatabaseName("bluewhale_im")
            .withUsername("whale_test")
            .withPassword("whale_test");

    @DynamicPropertySource
    static void datasource(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", MYSQL::getJdbcUrl);
        registry.add("spring.datasource.username", MYSQL::getUsername);
        registry.add("spring.datasource.password", MYSQL::getPassword);
        registry.add("spring.flyway.enabled", () -> "true");
    }

    /** 用户目录/回执服务走服务发现；测试里没有注册中心，返回空实例即可 */
    @MockitoBean
    private DiscoveryClient discoveryClient;

    /**
     * Redis 桩：本用例只验证数据库不变量，序号分配与限流实现均为
     * 「Redis 不可用则降级」，这里直接让 Redis 调用失败，避免依赖外部服务。
     */
    @MockitoBean
    private StringRedisTemplate redisTemplate;

    @Autowired
    private ImConversationService conversationService;

    @Autowired
    private ImMessageService messageService;

    @Autowired
    private ImConversationMapper conversationMapper;

    @Autowired
    private ImConversationMemberMapper memberMapper;

    @Autowired
    private ImMessageMapper messageMapper;

    @BeforeEach
    void bindTenant() {
        TenantContext.set(TENANT_ID);
    }

    @AfterEach
    void clearTenant() {
        TenantContext.clear();
    }

    @Test
    @DisplayName("发送幂等：同一 clientMsgId 重复提交只落一条，第二次返回首次消息")
    void sendShouldBeIdempotent() {
        ImConversationPo conversation = createGroup();
        SendMessageRequest request = request("it-" + UUID.randomUUID(), "hello");

        ImMessagePo first = messageService.send(conversation.getId(), USER_ID, request);
        ImMessagePo second = messageService.send(conversation.getId(), USER_ID, request);

        assertEquals(first.getId(), second.getId(), "重复提交必须返回首次落库消息");
        long rows = messageMapper.selectCount(new LambdaQueryWrapper<ImMessagePo>()
                .eq(ImMessagePo::getConversationId, conversation.getId()));
        assertEquals(1L, rows, "同一 clientMsgId 只能落一条");
    }

    @Test
    @DisplayName("撤回时限：落库超过窗口后本人撤回被拒")
    void recallShouldRejectAfterWindow() {
        ImConversationPo conversation = createGroup();
        ImMessagePo message = messageService.send(conversation.getId(), USER_ID,
                request("it-" + UUID.randomUUID(), "to recall"));

        LambdaUpdateWrapper<ImMessagePo> wrapper = new LambdaUpdateWrapper<>();
        wrapper.eq(ImMessagePo::getId, message.getId());
        wrapper.set(ImMessagePo::getCreateTime, LocalDateTime.now().minusHours(1));
        messageMapper.update(null, wrapper);

        assertThrows(BizException.class,
                () -> messageService.recall(conversation.getId(), USER_ID, message.getId()),
                "超过撤回窗口后本人撤回必须被拒");
    }

    @Test
    @DisplayName("已读上报：游标收敛到 lastSeq 且只前进不后退")
    void markReadShouldClampAndNeverRegress() {
        ImConversationPo conversation = createGroup();
        messageService.send(conversation.getId(), USER_ID, request("it-" + UUID.randomUUID(), "m1"));
        messageService.send(conversation.getId(), USER_ID, request("it-" + UUID.randomUUID(), "m2"));
        long lastSeq = conversationMapper.selectById(conversation.getId()).getLastSeq();

        /* 用从未发送过消息的成员：其游标起点为 0，才能验证「越界收敛」与「不回退」 */
        conversationService.markRead(conversation.getId(), OTHER_USER_ID, Long.MAX_VALUE);
        assertEquals(lastSeq, readSeq(conversation.getId(), OTHER_USER_ID), "越界上报必须收敛到 lastSeq");

        conversationService.markRead(conversation.getId(), OTHER_USER_ID, 1L);
        assertEquals(lastSeq, readSeq(conversation.getId(), OTHER_USER_ID), "游标不允许回退");
    }

    /**
     * 建一个含两名成员的群聊。
     *
     * @return 会话
     */
    private ImConversationPo createGroup() {
        CreateConversationRequest request = new CreateConversationRequest();
        request.setType("GROUP");
        request.setTitle("IT 群聊");
        request.setMemberIds(List.of(OTHER_USER_ID));
        return conversationService.create(USER_ID, request);
    }

    /**
     * 读取指定用户的已读游标。
     *
     * @param conversationId 会话ID
     * @param userId         用户ID
     * @return 已读序号
     */
    private long readSeq(Long conversationId, Long userId) {
        ImConversationMemberPo member = memberMapper.selectOne(new LambdaQueryWrapper<ImConversationMemberPo>()
                .eq(ImConversationMemberPo::getConversationId, conversationId)
                .eq(ImConversationMemberPo::getUserId, userId));
        return member == null || member.getLastReadSeq() == null ? 0L : member.getLastReadSeq();
    }

    /**
     * 构造发送请求。
     *
     * @param clientMsgId 幂等键
     * @param content     内容
     * @return 发送请求
     */
    private static SendMessageRequest request(String clientMsgId, String content) {
        SendMessageRequest request = new SendMessageRequest();
        request.setClientMsgId(clientMsgId);
        request.setContentType("TEXT");
        request.setContent(content);
        return request;
    }
}

package com.bluewhale.im.support;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.im.entity.ImMessage;
import com.bluewhale.im.mapper.ImMessageMapper;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executor;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/**
 * 已读回执补传：游标前进后，把本次读到的通知异步回传给消息服务。
 *
 * <p><b>为什么异步</b>：{@code markRead} 是高频接口（每次滚动都可能调用），回执补传需要
 * 一次 {@code im_message} 投影查询 + 一次 HTTP 上报，放在请求线程上会把「已读」这个
 * 轻操作拖成 DB + 网络往返。这里挪到独立有界线程池，用户只等游标落库与未读数广播。</p>
 *
 * <p><b>为什么有界</b>：回执是尽力而为的低优先级任务，消息服务长时间不可用时不能无限
 * 排队——队列饱和直接丢弃（回执丢一条不影响消息本身，数据库仍是事实源）。</p>
 *
 * <p><b>租户必须手工传播</b>：{@code im_message} 的投影查询依赖租户插件追加条件，
 * 而插件在 {@code TenantContext} 为空时整体跳过；线程池任务在提交线程捕获租户、
 * 执行线程绑定并在结束后复位，避免查询跨租户或写错租户。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class ImReadReceiptReporter {

    /** 回执补传排队上限 */
    static final int QUEUE_CAPACITY = 500;

    /** 回执异步线程名 */
    private static final String THREAD_NAME = "im-read-receipt";

    /** 消息服务生成的幂等键前缀 */
    private static final String CLIENT_MSG_PREFIX = "msg-";

    private final ImMessageMapper messageMapper;

    private final ImMessageReceiptClient receiptClient;

    private final Executor executor;

    /**
     * 构造回执补传器（生产用有界单线程池）。
     *
     * @param messageMapper 消息 Mapper（投影 {@code tenant_id} / {@code client_msg_id}）
     * @param receiptClient 回执上报客户端
     */
    @Autowired
    public ImReadReceiptReporter(ImMessageMapper messageMapper, ImMessageReceiptClient receiptClient) {
        this(messageMapper, receiptClient, newReceiptExecutor(QUEUE_CAPACITY));
    }

    /**
     * 测试用构造：可注入执行器（如直接在当前线程执行）。
     *
     * @param messageMapper 消息 Mapper
     * @param receiptClient 回执上报客户端
     * @param executor      执行器
     */
    ImReadReceiptReporter(ImMessageMapper messageMapper, ImMessageReceiptClient receiptClient, Executor executor) {
        this.messageMapper = messageMapper;
        this.receiptClient = receiptClient;
        this.executor = executor;
    }

    /**
     * 提交一次回执补传（游标不前进时调用方不应提交）。
     *
     * @param conversationId 会话ID
     * @param fromExclusive  上次已读序号（不含）
     * @param toInclusive    本次已读序号（含）
     */
    public void reportAfterRead(Long conversationId, long fromExclusive, long toInclusive) {
        if (conversationId == null || toInclusive <= fromExclusive) {
            return;
        }
        Long tenantId = TenantContext.get();
        try {
            executor.execute(() -> runInTenant(tenantId, conversationId, fromExclusive, toInclusive));
        } catch (RejectedExecutionException e) {
            log.warn("已读回执队列饱和，本次回执跳过: conversationId={}, seq={}-{}",
                    conversationId, fromExclusive, toInclusive);
        }
    }

    /**
     * 在指定租户上下文执行补传，结束后复位执行线程原值。
     *
     * @param tenantId       提交线程捕获的租户（可空）
     * @param conversationId 会话ID
     * @param fromExclusive  上次已读序号（不含）
     * @param toInclusive    本次已读序号（含）
     */
    private void runInTenant(Long tenantId, Long conversationId, long fromExclusive, long toInclusive) {
        Long previous = TenantContext.get();
        TenantContext.set(tenantId);
        try {
            backfill(conversationId, fromExclusive, toInclusive);
        } catch (RuntimeException e) {
            log.warn("已读回执补传失败（忽略）: conversationId={}", conversationId, e);
        } finally {
            if (previous == null) {
                TenantContext.clear();
            } else {
                TenantContext.set(previous);
            }
        }
    }

    /**
     * 取游标区间内消息服务投递的通知，按租户批量回传。
     *
     * @param conversationId 会话ID
     * @param fromExclusive  上次已读序号（不含）
     * @param toInclusive    本次已读序号（含）
     */
    private void backfill(Long conversationId, long fromExclusive, long toInclusive) {
        // im_message 实体不含 tenant_id（由租户插件统一维护），这里显式投影列
        QueryWrapper<ImMessage> wrapper = new QueryWrapper<>();
        wrapper.select("tenant_id", "client_msg_id")
                .eq("conversation_id", conversationId)
                .gt("seq", fromExclusive)
                .le("seq", toInclusive)
                .likeRight("client_msg_id", CLIENT_MSG_PREFIX);
        List<Map<String, Object>> rows = messageMapper.selectMaps(wrapper);
        if (rows.isEmpty()) {
            return;
        }
        Map<Long, List<String>> idsByTenant = new HashMap<>();
        for (Map<String, Object> row : rows) {
            Object tenant = row.get("tenant_id");
            Object clientMsgId = row.get("client_msg_id");
            if (tenant == null || clientMsgId == null) {
                continue;
            }
            idsByTenant.computeIfAbsent(((Number) tenant).longValue(), key -> new ArrayList<>())
                    .add(String.valueOf(clientMsgId));
        }
        idsByTenant.forEach(receiptClient::reportRead);
    }

    /**
     * 构造回执补传线程池：单线程 + 有界队列 + 丢弃最旧。
     *
     * @param capacity 队列容量
     * @return 有界执行器
     */
    static ThreadPoolExecutor newReceiptExecutor(int capacity) {
        return new ThreadPoolExecutor(1, 1, 0L, TimeUnit.MILLISECONDS,
                new LinkedBlockingQueue<>(Math.max(1, capacity)),
                runnable -> {
                    Thread thread = new Thread(runnable, THREAD_NAME);
                    thread.setDaemon(true);
                    return thread;
                },
                new ThreadPoolExecutor.DiscardOldestPolicy());
    }

    /**
     * 关闭线程池。
     */
    @PreDestroy
    void shutdown() {
        if (executor instanceof ThreadPoolExecutor pool) {
            pool.shutdownNow();
        }
    }
}

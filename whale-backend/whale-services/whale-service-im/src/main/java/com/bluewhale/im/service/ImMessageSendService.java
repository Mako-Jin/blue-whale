package com.bluewhale.im.service;

import com.bluewhale.im.dto.SendMessageRequest;
import com.bluewhale.im.po.ImMessagePo;
import com.bluewhale.im.vo.MessageVO;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * 发送消息应用服务：落库、触发机器人、装配视图对象。
 *
 * <p>把「发送 + 机器人钩子 + 响应装配」收敛在服务层，controller 不再直接依赖
 * {@link ImMessagePo} 实体（T-18 分层约束）。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ImMessageSendService {

    private final ImMessageService messageService;

    private final ImAgentChatService agentChatService;

    /**
     * 发送用户消息并按需触发机器人回复。
     *
     * @param conversationId  会话ID
     * @param userId          当前用户ID
     * @param request         发送请求（{@code clientMsgId} 幂等）
     * @param permissionCodes 网关注入的权限码（机器人工具调用放行用）
     * @return 消息视图
     */
    public MessageVO send(Long conversationId, Long userId, SendMessageRequest request, String permissionCodes) {
        ImMessagePo message = messageService.send(conversationId, userId, request);
        triggerAgentAfterCommit(message, permissionCodes);
        return ImMessageService.toVo(message);
    }

    /**
     * 事务提交后再触发机器人。
     *
     * <p>{@link ImMessageService#send} 自带事务，直接调用时本方法返回已提交；但一旦将来被外层
     * 事务包住（{@code REQUIRED} 会加入外层），在提交前触发会让异步回答线程查不到这条消息，
     * 表现为「有时候机器人说找不到消息」。这里统一挂到提交后，无事务上下文时当场执行。</p>
     *
     * <p>触发失败只记日志：消息本身已经落库并广播，机器人回答属于附加能力，不能因为
     * 机器人链路异常把发送接口变成 500。</p>
     *
     * @param message         已落库消息
     * @param permissionCodes 权限码
     */
    private void triggerAgentAfterCommit(ImMessagePo message, String permissionCodes) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    triggerAgent(message, permissionCodes);
                }
            });
            return;
        }
        triggerAgent(message, permissionCodes);
    }

    /**
     * 触发机器人回答（异常不外抛）。
     *
     * @param message         已落库消息
     * @param permissionCodes 权限码
     */
    private void triggerAgent(ImMessagePo message, String permissionCodes) {
        try {
            agentChatService.onUserMessage(message, permissionCodes);
        } catch (RuntimeException e) {
            log.warn("机器人触发失败（消息已发送，忽略）: messageId={}", message.getId(), e);
        }
    }
}

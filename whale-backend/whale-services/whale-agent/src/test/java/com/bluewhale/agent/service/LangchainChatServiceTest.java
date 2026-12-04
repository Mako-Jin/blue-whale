package com.bluewhale.agent.service;

import com.bluewhale.agent.config.AgentProperties;
import com.bluewhale.agent.dto.ChatRequest;
import com.bluewhale.agent.entity.AgentConversation;
import com.bluewhale.agent.entity.AgentMessage;
import com.bluewhale.agent.support.langchain.LangchainStreamClient;
import org.junit.jupiter.api.Test;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.BiConsumer;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * LangChain 引擎问答：SSE 透传、引用落库与上游失败处理。
 *
 * <p>流客户端以 mock 注入：这里要验证的是本服务对事件的状态机与落库行为，
 * 真实 HTTP/SSE 往返交给集成测试；用本地 HttpServer 曾在 CI 上偶发
 * 「事件尚未读完就断言」的假失败（run#47327263919），与业务逻辑无关。</p>
 *
 * @author BlueWhale
 */
class LangchainChatServiceTest {

    private static final String META = "{\"conversationId\":\"5\",\"intent\":\"SEMANTIC\","
            + "\"degraded\":false,\"citations\":[]}";

    private static final String DELTA = "{\"text\":\"网关 [S1]。\"}";

    private static final String DONE = "{\"tokens\":12,\"degraded\":false,\"citations\":["
            + "{\"sourceId\":\"S1\",\"kind\":\"chunk\",\"path\":\"docs/a.md\","
            + "\"startLine\":1,\"endLine\":2,\"snippet\":\"x\"}]}";

    @Test
    void relaysAnswerAndPersistsCitations() throws Exception {
        AgentConversationService conversationService = mock(AgentConversationService.class);
        AgentConversation conversation = new AgentConversation();
        conversation.setId(5L);
        when(conversationService.resolve(isNull(), eq(7L), anyString(), isNull())).thenReturn(conversation);
        AtomicLong messageIds = new AtomicLong(100);
        when(conversationService.append(anyLong(), anyString(), anyString(), any(), anyInt()))
                .thenAnswer(invocation -> {
                    AgentMessage message = new AgentMessage();
                    message.setId(messageIds.getAndIncrement());
                    return message;
                });
        LangchainStreamClient streamClient = mock(LangchainStreamClient.class);
        doAnswer(invocation -> {
            @SuppressWarnings("unchecked")
            BiConsumer<String, String> consumer = invocation.getArgument(3);
            consumer.accept("meta", META);
            consumer.accept("delta", DELTA);
            consumer.accept("done", DONE);
            return null;
        }).when(streamClient).stream(anyString(), anyLong(), anyString(), any());

        SseEmitter emitter = service(conversationService, streamClient).chat(request(), 7L, "sys:agent:chat");

        assertNotNull(emitter);
        verify(conversationService, timeout(3000))
                .append(eq(5L), eq(AgentConversationService.ROLE_ASSISTANT), eq("网关 [S1]。"), contains("S1"), eq(12));
        verify(conversationService, timeout(3000)).touch(conversation);
    }

    @Test
    void reportsErrorWhenUpstreamUnavailable() throws Exception {
        AgentConversationService conversationService = mock(AgentConversationService.class);
        AgentConversation conversation = new AgentConversation();
        conversation.setId(5L);
        when(conversationService.resolve(any(), any(), anyString(), any())).thenReturn(conversation);
        LangchainStreamClient streamClient = mock(LangchainStreamClient.class);
        doThrow(new IOException("whale-ai 返回 HTTP 503"))
                .when(streamClient).stream(anyString(), anyLong(), anyString(), any());

        service(conversationService, streamClient).chat(request(), 7L, "sys:agent:chat");

        verify(conversationService, timeout(3000))
                .append(eq(5L), eq(AgentConversationService.ROLE_USER), anyString(), isNull(), eq(0));
        Thread.sleep(500);
        verify(conversationService, never())
                .append(eq(5L), eq(AgentConversationService.ROLE_ASSISTANT), anyString(), any(), anyInt());
    }

    private static LangchainChatService service(AgentConversationService conversationService,
                                                LangchainStreamClient streamClient) {
        return new LangchainChatService(conversationService, streamClient, new AgentProperties());
    }

    private static ChatRequest request() {
        ChatRequest request = new ChatRequest();
        request.setQuestion("网关端口？");
        return request;
    }
}

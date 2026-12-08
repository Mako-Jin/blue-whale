package com.bluewhale.im.ws;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * {@link ImPushDispatcher} 单元测试：本地优先、远端定向、离线丢弃。
 *
 * @author BlueWhale
 */
class ImPushDispatcherTest {

    private static final long USER_ID = 10L;

    private final WsSessionRegistry registry = mock(WsSessionRegistry.class);

    private final WsRouteTable routeTable = mock(WsRouteTable.class);

    private final WsPushRelay relay = mock(WsPushRelay.class);

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    private final ImPushDispatcher dispatcher =
            new ImPushDispatcher(registry, routeTable, relay, objectMapper);

    @Test
    @DisplayName("本地有连接：直接投本地，不查路由也不转发")
    void shouldDeliverLocally() {
        when(registry.hasSessions(USER_ID)).thenReturn(true);

        dispatcher.send(USER_ID, WsFrames.pong());

        verify(registry).sendPayload(eq(USER_ID), anyString());
        verifyNoInteractions(routeTable);
        verifyNoInteractions(relay);
    }

    @Test
    @DisplayName("本地无连接但路由指向其他实例：定向转发一次")
    void shouldRelayToRemoteInstance() {
        when(registry.hasSessions(USER_ID)).thenReturn(false);
        when(routeTable.lookup(USER_ID)).thenReturn("inst-b");

        dispatcher.send(List.of(USER_ID), WsFrames.pong());

        verify(relay).relay(eq(USER_ID), eq("inst-b"), anyString());
        verify(registry, never()).sendPayload(eq(USER_ID), anyString());
    }

    @Test
    @DisplayName("本地无连接且无路由：用户已离线，直接丢弃")
    void shouldDropWhenOffline() {
        when(registry.hasSessions(USER_ID)).thenReturn(false);
        when(routeTable.lookup(USER_ID)).thenReturn(null);

        dispatcher.send(USER_ID, WsFrames.pong());

        verify(registry, never()).sendPayload(eq(USER_ID), anyString());
        verifyNoInteractions(relay);
    }
}

package com.bluewhale.im.ws;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.time.Duration;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link WsRouteTable} 单元测试：登记续期、查询、按持有者删除与降级。
 *
 * @author BlueWhale
 */
class WsRouteTableTest {

    private static final long USER_ID = 7L;

    private static final String KEY = "whale:im:ws:route:7";

    private final StringRedisTemplate redisTemplate = mock(StringRedisTemplate.class);

    @SuppressWarnings("unchecked")
    private final ValueOperations<String, String> valueOperations = mock(ValueOperations.class);

    private final InstanceIdentity identity = new InstanceIdentity("inst-a");

    private final WsRouteTable routeTable = new WsRouteTable(redisTemplate, identity, 120L);

    /**
     * 绑定值操作桩。
     */
    @BeforeEach
    void setUp() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
    }

    @Test
    @DisplayName("登记路由：写入当前实例并设置 TTL")
    void shouldRegisterWithTtl() {
        routeTable.register(USER_ID);

        verify(valueOperations).set(KEY, "inst-a", Duration.ofSeconds(120L));
    }

    @Test
    @DisplayName("查询路由：返回当前持有实例")
    void shouldLookup() {
        when(valueOperations.get(KEY)).thenReturn("inst-b");

        assertEquals("inst-b", routeTable.lookup(USER_ID));
    }

    @Test
    @DisplayName("删除路由：仅当持有者是本实例时才删")
    void shouldDeleteOnlyWhenOwner() {
        when(valueOperations.get(KEY)).thenReturn("inst-a");

        routeTable.unregister(USER_ID);

        verify(redisTemplate).delete(KEY);
    }

    @Test
    @DisplayName("删除路由：用户已迁到其他实例时不删，避免把新连接的路由删掉")
    void shouldKeepRouteOwnedByOtherInstance() {
        when(valueOperations.get(KEY)).thenReturn("inst-b");

        routeTable.unregister(USER_ID);

        verify(redisTemplate, never()).delete(anyString());
    }

    @Test
    @DisplayName("Redis 故障：查询降级为 null，不影响本地推送")
    void shouldReturnNullWhenRedisFails() {
        when(valueOperations.get(anyString())).thenThrow(new IllegalStateException("redis down"));

        assertNull(routeTable.lookup(USER_ID));
    }

    @Test
    @DisplayName("Redis 故障：登记失败只记录日志，不抛异常")
    void shouldSwallowRegisterFailure() {
        doThrow(new IllegalStateException("redis down"))
                .when(valueOperations).set(anyString(), anyString(), any(Duration.class));

        routeTable.register(USER_ID);
    }
}

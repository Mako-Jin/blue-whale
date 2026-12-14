package com.bluewhale.map.support;

import com.bluewhale.map.config.MapProperties;
import com.bluewhale.map.po.MapGeocodeCachePo;
import com.bluewhale.map.mapper.MapGeocodeCacheMapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 解析缓存读路径测试。
 *
 * <p>重点不在「能不能读出来」，而在两件会悄悄劣化的事：命中计数是否按采样率落库、
 * 计数或解析失败时是否仍把命中结果返回给调用方。</p>
 *
 * @author BlueWhale
 */
class MapCacheSupportTest {

    /** 供应商名 */
    private static final String PROVIDER = "amap";

    /** 查询类型 */
    private static final String TYPE = MapCacheSupport.TYPE_GEOCODE;

    /** 缓存键 */
    private static final String KEY = "abc123";

    /** 缓存 Mapper */
    private MapGeocodeCacheMapper cacheMapper;

    /** 服务配置 */
    private MapProperties properties;

    /** 被测对象 */
    private MapCacheSupport support;

    @BeforeEach
    void setUp() {
        cacheMapper = mock(MapGeocodeCacheMapper.class);
        properties = new MapProperties();
        support = new MapCacheSupport(cacheMapper, properties, new ObjectMapper());
        when(cacheMapper.selectOne(any())).thenReturn(row("{\"city\":\"北京\"}", 1L));
    }

    @Test
    @DisplayName("采样率 1：每次命中都记一次")
    void countsEveryHitWhenRateIsOne() {
        properties.getCache().setHitCountSampleRate(1);

        support.get(PROVIDER, TYPE, KEY, Map.class);
        support.get(PROVIDER, TYPE, KEY, Map.class);
        support.get(PROVIDER, TYPE, KEY, Map.class);

        verify(cacheMapper, times(3)).increaseHit(1L);
    }

    @Test
    @DisplayName("采样率 N：每 N 次命中记 1 次（取模保证可断言）")
    void countsOnceEveryNthHit() {
        properties.getCache().setHitCountSampleRate(2);

        for (int i = 0; i < 4; i++) {
            support.get(PROVIDER, TYPE, KEY, Map.class);
        }

        verify(cacheMapper, times(2)).increaseHit(1L);
    }

    @Test
    @DisplayName("过期行按未命中处理，且不计数")
    void expiredRowIsMiss() {
        when(cacheMapper.selectOne(any())).thenReturn(row("\"x\"", -1L));
        assertNull(support.get(PROVIDER, TYPE, KEY, String.class));
        verify(cacheMapper, never()).increaseHit(anyLong());
    }

    @Test
    @DisplayName("缓存内容损坏按未命中处理，不计数也不抛")
    void brokenJsonIsMiss() {
        when(cacheMapper.selectOne(any())).thenReturn(row("{不是JSON", 1L));

        assertNull(support.get(PROVIDER, TYPE, KEY, String.class));
        verify(cacheMapper, never()).increaseHit(anyLong());
    }

    @Test
    @DisplayName("计数失败不影响本次命中：行可能刚被清理任务删掉")
    void countFailureKeepsHit() {
        properties.getCache().setHitCountSampleRate(1);
        when(cacheMapper.increaseHit(anyLong())).thenThrow(new IllegalStateException("行已删除"));

        Map<String, Object> value = support.get(PROVIDER, TYPE, KEY, Map.class);

        assertEquals("北京", value.get("city"));
    }

    @Test
    @DisplayName("缓存关闭时直接返回未命中，不查库")
    void disabledCacheSkipsQuery() {
        properties.getCache().setEnabled(false);

        assertNull(support.get(PROVIDER, TYPE, KEY, String.class));
        verify(cacheMapper, never()).selectOne(any());
    }

    /**
     * 构造缓存行；{@code expireOffsetHours} 为正表示未过期，为负表示已过期
     *
     * @param json              结果 JSON
     * @param expireOffsetHours 相对当前时间的过期偏移（小时）
     * @return 缓存行
     */
    private MapGeocodeCachePo row(String json, long expireOffsetHours) {
        MapGeocodeCachePo row = new MapGeocodeCachePo();
        row.setId(1L);
        row.setProvider(PROVIDER);
        row.setQueryType(TYPE);
        row.setCacheKey(KEY);
        row.setResultJson(json);
        row.setExpireTime(LocalDateTime.now().plusHours(expireOffsetHours));
        return row;
    }
}

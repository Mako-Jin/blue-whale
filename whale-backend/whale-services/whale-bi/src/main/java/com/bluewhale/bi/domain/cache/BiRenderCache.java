package com.bluewhale.bi.domain.cache;

import java.util.Optional;

/**
 * 渲染缓存端口（已发布快照的组件取数结果）。
 *
 * <p>缓存只是性能优化：读写异常一律视为未命中，不得影响取数正确性。</p>
 *
 * @author BlueWhale
 */
public interface BiRenderCache {

    /**
     * 读取缓存。
     *
     * @param key 缓存键
     * @return 缓存内容
     */
    Optional<String> get(String key);

    /**
     * 写入缓存。
     *
     * @param key 缓存键
     * @param value 缓存内容（JSON）
     * @param ttlSeconds 过期时间（秒）
     */
    void put(String key, String value, long ttlSeconds);
}

package com.bluewhale.map.support;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.map.config.MapProperties;
import com.bluewhale.map.po.MapGeocodeCachePo;
import com.bluewhale.map.mapper.MapGeocodeCacheMapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicLong;

/**
 * 解析结果缓存。
 *
 * <p><b>缓存的是「对外结果」而不是「供应商原始响应」</b>：原始响应里带着各家自己的坐标系与
 * 字段命名，缓存它等于把供应商差异固化进数据库，换供应商时必须整表清空。</p>
 *
 * <p><b>键里必须有坐标系与供应商</b>：同一串数字配上不同坐标系是两个地点，
 * 同一地址在不同供应商可能落在相邻两栋楼。少放一段就会出现「切配置后位置自己变了」。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class MapCacheSupport {

    /** 查询类型：地址解析 */
    public static final String TYPE_GEOCODE = "GEOCODE";

    /** 查询类型：逆地理 */
    public static final String TYPE_REGEO = "REGEO";

    /** 查询类型：地点检索 */
    public static final String TYPE_POI = "POI";

    /** 缓存表 Mapper */
    private final MapGeocodeCacheMapper cacheMapper;

    /** 服务配置 */
    private final MapProperties properties;

    /** JSON 序列化器 */
    private final ObjectMapper objectMapper;

    /** 命中计数器：只用于采样（每 N 次记 1 次），进程内计数，重启归零不影响统计意义 */
    private final AtomicLong hitCounter = new AtomicLong();

    /**
     * 规整查询文本：去首尾空白、压缩连续空白、转小写
     *
     * @param text 原始文本
     * @return 规整后文本
     */
    public String normalize(String text) {
        if (text == null) {
            return "";
        }
        return text.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    /**
     * 计算缓存键（SHA-256 十六进制）
     *
     * @param text 规整后的查询文本（可含多段）
     * @return 64 位十六进制串
     */
    public String keyOf(String text) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(text.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("当前运行环境缺少 SHA-256", ex);
        }
    }

    /**
     * 读取缓存
     *
     * @param provider 供应商名
     * @param type     查询类型
     * @param cacheKey 缓存键
     * @param clazz    结果类型
     * @param <T>      结果类型
     * @return 缓存结果；未命中或已过期返回 {@code null}
     */
    public <T> T get(String provider, String type, String cacheKey, Class<T> clazz) {
        if (!properties.getCache().isEnabled()) {
            return null;
        }
        MapGeocodeCachePo row = findRow(provider, type, cacheKey);
        if (row == null || row.getExpireTime() == null || row.getExpireTime().isBefore(LocalDateTime.now())) {
            return null;
        }
        try {
            T value = objectMapper.readValue(row.getResultJson(), clazz);
            countHit(row);
            return value;
        } catch (Exception ex) {
            // 缓存内容坏了就当没命中：化掉它比让整个接口 500 更划算
            log.warn("缓存内容无法解析，按未命中处理：provider={}，type={}，key={}", provider, type, cacheKey);
            return null;
        }
    }

    /**
     * 记录一次命中（按采样率）。
     *
     * <p><b>为什么采样</b>：命中计数是纯统计量，但逐次记录会把「读缓存」变成「写库」——
     * 热点地址上每次读都更新同一行，形成行锁竞争；这张表的 {@code update_time} 还带
     * {@code ON UPDATE}，等于每读一次写两列。按 {@code hit-count-sample-rate} 每 N 次记 1 次，
     * 写库量降一个量级，代价是 {@code hit_count} 成为近似值（算真实命中数要乘回采样率）。</p>
     *
     * <p><b>为什么取模而不是随机数</b>：取模是确定性的，「第 N 次必记」可以被测试断言；
     * 用随机数只能断言「概率大致如此」，等于没测。</p>
     *
     * <p>计数失败不影响本次命中：缓存行可能刚被清理任务删掉，UPDATE 影响 0 行或抛错，
     * 都不该让一个本来能命中的读请求失败。</p>
     *
     * @param row 命中的缓存行
     */
    private void countHit(MapGeocodeCachePo row) {
        if (!shouldCountHit()) {
            return;
        }
        try {
            cacheMapper.increaseHit(row.getId());
        } catch (RuntimeException ex) {
            log.debug("命中计数失败（不影响本次命中）：id={}，原因={}", row.getId(), ex.getMessage());
        }
    }

    /**
     * 本次命中是否要落库计数
     *
     * @return 是否计数
     */
    private boolean shouldCountHit() {
        int rate = properties.getCache().getHitCountSampleRate();
        if (rate <= 1) {
            return true;
        }
        return hitCounter.incrementAndGet() % rate == 0;
    }

    /**
     * 写入缓存（存在即覆盖）
     *
     * @param provider  供应商名
     * @param type      查询类型
     * @param cacheKey  缓存键
     * @param queryText 原始查询文本（排障用）
     * @param value     结果对象
     */
    public void put(String provider, String type, String cacheKey, String queryText, Object value) {
        if (!properties.getCache().isEnabled()) {
            return;
        }
        if (queryText != null && queryText.length() > properties.getCache().getMaxTextLength()) {
            return;
        }
        try {
            String json = objectMapper.writeValueAsString(value);
            MapGeocodeCachePo row = findRow(provider, type, cacheKey);
            if (row == null) {
                row = new MapGeocodeCachePo();
                row.setProvider(provider);
                row.setQueryType(type);
                row.setCacheKey(cacheKey);
                row.setQueryText(truncate(queryText));
                row.setResultJson(json);
                row.setHitCount(0L);
                row.setExpireTime(expireAt());
                insertQuietly(row);
                return;
            }
            row.setResultJson(json);
            row.setExpireTime(expireAt());
            cacheMapper.updateById(row);
        } catch (Exception ex) {
            // 缓存写失败不影响主流程：这次多花一次配额，下次还会再试
            log.warn("写缓存失败：provider={}，type={}，原因={}", provider, type, ex.getMessage());
        }
    }

    /**
     * 查询缓存行
     *
     * @param provider 供应商名
     * @param type     查询类型
     * @param cacheKey 缓存键
     * @return 缓存行；不存在返回 {@code null}
     */
    private MapGeocodeCachePo findRow(String provider, String type, String cacheKey) {
        LambdaQueryWrapper<MapGeocodeCachePo> wrapper = new LambdaQueryWrapper<MapGeocodeCachePo>()
                .eq(MapGeocodeCachePo::getProvider, provider)
                .eq(MapGeocodeCachePo::getQueryType, type)
                .eq(MapGeocodeCachePo::getCacheKey, cacheKey)
                .last("LIMIT 1");
        return cacheMapper.selectOne(wrapper);
    }

    /**
     * 插入缓存行，主键冲突视为已存在（并发下同一地址被同时解析）
     *
     * @param row 缓存行
     */
    private void insertQuietly(MapGeocodeCachePo row) {
        try {
            cacheMapper.insert(row);
        } catch (DuplicateKeyException ex) {
            log.debug("缓存行已存在，跳过写入：provider={}，key={}", row.getProvider(), row.getCacheKey());
        }
    }

    /**
     * 计算过期时间
     *
     * @return 过期时间
     */
    private LocalDateTime expireAt() {
        return LocalDateTime.now().plusHours(properties.getCache().getTtlHours());
    }

    /**
     * 截断查询文本到列宽
     *
     * @param text 原始文本
     * @return 截断后的文本
     */
    private String truncate(String text) {
        if (text == null) {
            return null;
        }
        int max = properties.getCache().getMaxTextLength();
        return text.length() > max ? text.substring(0, max) : text;
    }
}

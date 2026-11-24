package com.bluewhale.i18n;

import com.bluewhale.i18n.support.I18nLocales;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.MessageSource;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.context.NoSuchMessageException;
import org.springframework.context.support.MessageSourceSupport;
import org.springframework.data.redis.core.StringRedisTemplate;

import java.time.Duration;
import java.util.Collections;
import java.util.Locale;
import java.util.Map;
import java.util.WeakHashMap;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

/**
 * 三级回退国际化 MessageSource：数据库 > 属性文件 > 默认值
 * <ol>
 *     <li>优先查数据库（经 {@link com.bluewhale.i18n.spi.I18nDatabaseProvider}，结果走 Redis 缓存）</li>
 *     <li>未命中 → 委托属性文件 MessageSource（basename 可配，默认 classpath:i18n/messages）</li>
 *     <li>仍未命中 → 返回调用方默认值；连默认值都没有 → 返回 code 本身（永不抛 NoSuchMessageException）</li>
 * </ol>
 * Redis 不可用时自动降级直查数据库；无 Redis / 无数据源环境均可优雅退化。
 *
 * @author BlueWhale
 */
@Slf4j
public class WhaleMessageSource extends MessageSourceSupport implements MessageSource {

    /**
     * 数据库与属性文件均未命中时的空值哨兵（防缓存穿透）
     */
    static final String NEGATIVE_SENTINEL = "";

    /**
     * 空值哨兵 TTL（秒），短于正常缓存，便于误缓存后尽快恢复
     */
    private static final long NEGATIVE_TTL_SECONDS = 60;

    /**
     * 请求上下文缺失时的默认 Locale：显式 zh-CN，绝不取 JVM 默认。
     *
     * <p>与网关 / 前端默认口径（LocaleSupport.DEFAULT_LANGUAGE）一致；SDK 不依赖
     * common-core，故在此以语言标签字面量显式构造，避免 JVM 语言为 en 时漂移。</p>
     */
    private static final Locale DEFAULT_LOCALE = Locale.forLanguageTag("zh-CN");

    /**
     * Redis 异常告警限流间隔（毫秒）
     */
    private static final long REDIS_WARN_INTERVAL_MS = 60_000L;

    /**
     * 进程内原始文案缓存 TTL（毫秒）。
     *
     * <p>属性文件命中结果也会进入三级缓存；概览等一次请求会解析数百条文案，若每次都走
     * Redis/数据库，Redis 不可用时会形成 DB 风暴。这里用短 TTL 进程内缓存兜底，管理端
     * 更新时由 {@link I18nCacheEvictHelper} 精确清理本机缓存，其他实例最多滞后一个 TTL。</p>
     */
    private static final long LOCAL_TTL_MILLIS = 60_000L;

    /**
     * 进程内空值哨兵 TTL（毫秒），短于正常缓存，便于新增文案尽快生效
     */
    private static final long LOCAL_NEGATIVE_TTL_MILLIS = 5_000L;

    /**
     * 进程内缓存最大条目数：超出后整体清空，防止极端 key 空间撑爆内存
     */
    private static final int LOCAL_MAX_ENTRIES = 4096;

    /**
     * 已创建的实例（弱引用），供管理端清理本机进程内缓存
     */
    private static final Map<WhaleMessageSource, Boolean> INSTANCES =
            Collections.synchronizedMap(new WeakHashMap<>());

    private final WhaleI18nProperties properties;
    private final MessageSource propertiesMessageSource;
    private final com.bluewhale.i18n.spi.I18nDatabaseProvider databaseProvider;
    private final StringRedisTemplate redisTemplate;

    /**
     * 进程内原始文案缓存：值为未经 MessageFormat 渲染的模板，args 在返回前渲染
     */
    private final Map<String, LocalEntry> localCache = new ConcurrentHashMap<>();

    /**
     * Redis 异常日志限流（同一时间窗口只打一条 warn）
     */
    private final AtomicLong lastRedisWarnAt = new AtomicLong(0L);

    /**
     * 构造三级回退 MessageSource
     *
     * @param properties              i18n 配置属性
     * @param propertiesMessageSource 属性文件消息源（第二级回退）
     * @param databaseProvider        数据库文案提供者，可为 null
     * @param redisTemplate           Redis 操作模板，可为 null
     */
    public WhaleMessageSource(WhaleI18nProperties properties,
                              MessageSource propertiesMessageSource,
                              com.bluewhale.i18n.spi.I18nDatabaseProvider databaseProvider,
                              StringRedisTemplate redisTemplate) {
        this.properties = properties;
        this.propertiesMessageSource = propertiesMessageSource;
        this.databaseProvider = databaseProvider;
        this.redisTemplate = redisTemplate;
        INSTANCES.put(this, Boolean.TRUE);
    }

    /**
     * 构造 Redis 缓存 key：{cachePrefix}:{locale}:{code}
     */
    public static String buildCacheKey(String cachePrefix, String locale, String code) {
        return cachePrefix + ":" + locale + ":" + code;
    }

    @Override
    public String getMessage(String code, Object[] args, String defaultMessage, Locale locale) {
        Locale localeToUse = locale != null ? locale : DEFAULT_LOCALE;
        String resolved = resolveCode(code, args, localeToUse);
        if (resolved != null) {
            return resolved;
        }
        // 三级回退：默认值；连默认值都没有 → 返回 code 本身，保证展示层永不空
        return defaultMessage != null ? defaultMessage : code;
    }

    @Override
    public String getMessage(String code, Object[] args, Locale locale) throws NoSuchMessageException {
        // 保持 MessageSource 语义但永不抛异常：未命中返回 code 本身
        return getMessage(code, args, null, locale);
    }

    @Override
    public String getMessage(MessageSourceResolvable resolvable, Locale locale) throws NoSuchMessageException {
        Locale localeToUse = locale != null ? locale : DEFAULT_LOCALE;
        String[] codes = resolvable.getCodes();
        if (codes != null) {
            for (String code : codes) {
                String resolved = resolveCode(code, resolvable.getArguments(), localeToUse);
                if (resolved != null) {
                    return resolved;
                }
            }
        }
        String defaultMessage = resolvable.getDefaultMessage();
        if (defaultMessage != null) {
            return defaultMessage;
        }
        return (codes != null && codes.length > 0) ? codes[0] : "";
    }

    /**
     * 按优先级解析：进程内缓存 → Redis 缓存 → 数据库 → 属性文件
     *
     * <p>数据库与属性文件的结果都会写入缓存，保证「数据库优先」不会退化成每条文案
     * 每次都查库；缓存值保存原始模板，参数在返回前渲染，避免不同参数值撑爆缓存。</p>
     *
     * @return 命中的消息文本；三级均未命中返回 null
     */
    private String resolveCode(String code, Object[] args, Locale locale) {
        // 统一存储口径：zh-CN / en / Locale.ENGLISH 一律归一到 zh_CN / en_US，
        // 否则管理端按 BCP-47 写入的行永远匹配不上，且缓存键会出现两种写法
        String localeKey = I18nLocales.toKey(locale);
        String cacheKey = buildCacheKey(properties.getCachePrefix(), localeKey, code);

        // 第零级：进程内缓存（原始模板）
        LocalEntry local = getLocal(cacheKey);
        if (local != null) {
            return local.value().isEmpty() ? null : renderMessage(local.value(), args, locale);
        }

        // 第一级：数据库（经 Redis 缓存）
        String cached = getFromCache(cacheKey);
        if (cached != null) {
            putLocal(cacheKey, cached, cached.isEmpty() ? LOCAL_NEGATIVE_TTL_MILLIS : LOCAL_TTL_MILLIS);
            // 空哨兵：数据库与属性文件均已确认未命中，直接走默认值
            return cached.isEmpty() ? null : renderMessage(cached, args, locale);
        }
        String dbText = lookupDatabase(code, localeKey);
        if (dbText != null) {
            putInCache(cacheKey, dbText, Duration.ofSeconds(properties.getCacheTtlSeconds()));
            putLocal(cacheKey, dbText, LOCAL_TTL_MILLIS);
            return renderMessage(dbText, args, locale);
        }

        // 第二级：属性文件（缓存原始模板，避免回退文案每次重复查库）
        String propText = lookupProperties(code, locale);
        if (propText != null) {
            putInCache(cacheKey, propText, Duration.ofSeconds(properties.getCacheTtlSeconds()));
            putLocal(cacheKey, propText, LOCAL_TTL_MILLIS);
            return renderMessage(propText, args, locale);
        }

        // 第三级：均未命中，缓存空值哨兵防止穿透，并留下可排查的缺键线索
        putInCache(cacheKey, NEGATIVE_SENTINEL, Duration.ofSeconds(NEGATIVE_TTL_SECONDS));
        putLocal(cacheKey, NEGATIVE_SENTINEL, LOCAL_NEGATIVE_TTL_MILLIS);
        log.debug("[whale-i18n] 词条未命中：code={}, locale={}", code, localeKey);
        return null;
    }

    /**
     * 使用 MessageFormat 渲染 {0} 参数占位
     */
    private String renderMessage(String message, Object[] args, Locale locale) {
        return formatMessage(message, args, locale);
    }

    /**
     * 查询数据库文案
     *
     * @param code      消息编码
     * @param localeKey 语言环境字符串
     * @return 命中的文案；未命中或异常时返回 null
     */
    private String lookupDatabase(String code, String localeKey) {
        if (databaseProvider == null) {
            return null;
        }
        try {
            return databaseProvider.findMessage(code, localeKey);
        } catch (Exception ex) {
            log.warn("[whale-i18n] 数据库查询异常，回退属性文件。code={}, locale={}", code, localeKey, ex);
            return null;
        }
    }

    /**
     * 查询属性文件文案（原始模板，参数由调用方统一渲染）
     *
     * @param code   消息编码
     * @param locale 语言环境
     * @return 命中的原始模板；未命中时返回 null
     */
    private String lookupProperties(String code, Locale locale) {
        if (propertiesMessageSource == null) {
            return null;
        }
        try {
            return propertiesMessageSource.getMessage(code, null, locale);
        } catch (NoSuchMessageException ex) {
            return null;
        }
    }

    /**
     * 读取进程内缓存
     *
     * @param cacheKey 缓存键
     * @return 未过期的缓存项；不存在或已过期时返回 null
     */
    private LocalEntry getLocal(String cacheKey) {
        LocalEntry entry = localCache.get(cacheKey);
        if (entry == null) {
            return null;
        }
        if (entry.expiresAt() > System.currentTimeMillis()) {
            return entry;
        }
        localCache.remove(cacheKey);
        return null;
    }

    /**
     * 写入进程内缓存
     *
     * @param cacheKey  缓存键
     * @param value     原始模板或空值哨兵
     * @param ttlMillis 过期时间（毫秒）
     */
    private void putLocal(String cacheKey, String value, long ttlMillis) {
        if (localCache.size() >= LOCAL_MAX_ENTRIES) {
            localCache.clear();
        }
        localCache.put(cacheKey, new LocalEntry(value, System.currentTimeMillis() + ttlMillis));
    }

    /**
     * 清理所有实例的进程内缓存键（管理端更新后由 {@link I18nCacheEvictHelper} 调用）
     *
     * @param cacheKey 缓存键
     */
    static void evictLocal(String cacheKey) {
        synchronized (INSTANCES) {
            for (WhaleMessageSource source : INSTANCES.keySet()) {
                source.localCache.remove(cacheKey);
            }
        }
    }

    /**
     * 读取 Redis 缓存
     *
     * @param cacheKey 缓存键
     * @return 缓存值；未命中或异常时返回 null
     */
    private String getFromCache(String cacheKey) {
        if (redisTemplate == null) {
            return null;
        }
        try {
            return redisTemplate.opsForValue().get(cacheKey);
        } catch (Exception ex) {
            warnRedisDown("读取缓存", ex);
            return null;
        }
    }

    /**
     * 写入 Redis 缓存
     *
     * @param cacheKey 缓存键
     * @param value    缓存值
     * @param ttl      过期时间
     */
    private void putInCache(String cacheKey, String value, Duration ttl) {
        if (redisTemplate == null || ttl.isZero() || ttl.isNegative()) {
            return;
        }
        try {
            redisTemplate.opsForValue().set(cacheKey, value, ttl);
        } catch (Exception ex) {
            warnRedisDown("写入缓存", ex);
        }
    }

    /**
     * Redis 不可用时降级并限流打印 warn（默认每分钟最多一条）
     */
    private void warnRedisDown(String action, Exception ex) {
        long now = System.currentTimeMillis();
        long last = lastRedisWarnAt.get();
        if (now - last >= REDIS_WARN_INTERVAL_MS && lastRedisWarnAt.compareAndSet(last, now)) {
            log.warn("[whale-i18n] Redis 不可用（{}），已降级为直查数据库：{}", action, ex.getMessage());
        }
    }

    /**
     * 空值哨兵 TTL（秒），供 {@link I18nCacheEvictHelper} 等使用
     */
    static long negativeTtlSeconds() {
        return NEGATIVE_TTL_SECONDS;
    }

    /**
     * 进程内缓存条目
     *
     * @param value     原始模板或空值哨兵
     * @param expiresAt 过期时间戳（毫秒）
     */
    private record LocalEntry(String value, long expiresAt) {
    }
}

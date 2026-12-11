package com.bluewhale.bi.infrastructure.query;

import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiDatasource;
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 按数据源缓存的只读连接池。
 *
 * <p><b>只读两道锁</b>：池级 {@code readOnly=true}，并对每条新物理连接执行
 * {@code SET SESSION TRANSACTION READ ONLY}——前者只是驱动提示，后者才是 MySQL 侧生效的
 * 会话约束，缺一都可能被误写。</p>
 *
 * <p>池按数据源隔离并限制到 2 条连接：BI 是业务库的旁路消费者，不能把业务库连接借光。
 * 数据源更新/删除时必须 {@link #evict(Long)}，否则旧凭据可能继续被复用。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class BiDataSourcePoolManager {

    /** 单数据源最大连接数 */
    private static final int MAX_POOL_SIZE = 2;

    /** 建连超时（毫秒） */
    private static final long CONNECTION_TIMEOUT_MS = 10_000L;

    /** 连接校验超时（毫秒） */
    private static final long VALIDATION_TIMEOUT_MS = 5_000L;

    /** 空闲回收（毫秒） */
    private static final long IDLE_TIMEOUT_MS = 60_000L;

    /** 连接最大存活（毫秒） */
    private static final long MAX_LIFETIME_MS = 1_800_000L;

    /** MySQL 驱动类名（运行期依赖，编译期只用字符串） */
    private static final String DRIVER_CLASS = "com.mysql.cj.jdbc.Driver";

    /** 会话只读语句 */
    private static final String SESSION_READ_ONLY = "SET SESSION TRANSACTION READ ONLY";

    private final BiJdbcUrlBuilder urlBuilder;

    /** 数据源主键 → 连接池 */
    private final Map<Long, HikariDataSource> pools = new ConcurrentHashMap<>();

    /** 建池互斥锁（只在缓存未命中时竞争） */
    private final Object lock = new Object();

    /**
     * 获取（必要时创建）数据源连接池。
     *
     * @param datasource 数据源（必须已保存，带主键）
     * @param plainPassword 明文密码
     * @return 连接池
     * @throws com.bluewhale.common.core.exception.BizException 数据源未保存或配置非法
     */
    public HikariDataSource obtain(BiDatasource datasource, String plainPassword) {
        Long datasourceId = datasource.getId();
        if (datasourceId == null) {
            throw BiErrorCode.exception(BiErrorCode.DATASOURCE_NOT_FOUND, "数据源尚未保存，无法建立连接池");
        }
        HikariDataSource current = pools.get(datasourceId);
        if (current != null && !current.isClosed()) {
            return current;
        }
        synchronized (lock) {
            HikariDataSource cached = pools.get(datasourceId);
            if (cached != null && !cached.isClosed()) {
                return cached;
            }
            if (cached != null) {
                cached.close();
            }
            HikariDataSource created = create(datasource, plainPassword);
            pools.put(datasourceId, created);
            return created;
        }
    }

    /**
     * 关闭并移除数据源连接池。
     *
     * @param datasourceId 数据源主键
     */
    public void evict(Long datasourceId) {
        if (datasourceId == null) {
            return;
        }
        HikariDataSource removed = pools.remove(datasourceId);
        if (removed != null) {
            removed.close();
        }
    }

    /**
     * 应用关闭时释放全部连接池。
     */
    @PreDestroy
    public void closeAll() {
        pools.values().forEach(HikariDataSource::close);
        pools.clear();
    }

    /**
     * 创建只读连接池。
     *
     * @param datasource 数据源
     * @param plainPassword 明文密码
     * @return 连接池
     */
    private HikariDataSource create(BiDatasource datasource, String plainPassword) {
        HikariConfig config = new HikariConfig();
        config.setPoolName("bi-ds-" + datasource.getId());
        config.setDriverClassName(DRIVER_CLASS);
        config.setJdbcUrl(urlBuilder.build(datasource));
        config.setUsername(datasource.getUsername());
        config.setPassword(plainPassword);
        config.setReadOnly(true);
        config.setConnectionInitSql(SESSION_READ_ONLY);
        config.setMaximumPoolSize(MAX_POOL_SIZE);
        config.setMinimumIdle(0);
        config.setConnectionTimeout(CONNECTION_TIMEOUT_MS);
        config.setValidationTimeout(VALIDATION_TIMEOUT_MS);
        config.setIdleTimeout(IDLE_TIMEOUT_MS);
        config.setMaxLifetime(MAX_LIFETIME_MS);
        // 懒建连：首次 getConnection 时才真正连业务库，避免列表页因数据源宕机而卡住
        config.setInitializationFailTimeout(-1L);
        return new HikariDataSource(config);
    }
}

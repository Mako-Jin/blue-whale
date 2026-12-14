package com.bluewhale.common.mybatis.config;

import com.baomidou.mybatisplus.core.handlers.MetaObjectHandler;
import com.baomidou.mybatisplus.extension.plugins.MybatisPlusInterceptor;
import com.baomidou.mybatisplus.extension.plugins.handler.TenantLineHandler;
import com.baomidou.mybatisplus.extension.plugins.inner.OptimisticLockerInnerInterceptor;
import com.baomidou.mybatisplus.extension.plugins.inner.PaginationInnerInterceptor;
import com.baomidou.mybatisplus.extension.plugins.inner.TenantLineInnerInterceptor;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.common.tenant.TenantSqlProperties;
import net.sf.jsqlparser.expression.Expression;
import net.sf.jsqlparser.expression.LongValue;
import org.apache.ibatis.reflection.MetaObject;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

/**
 * MyBatis-Plus 通用配置：mapper 扫描、租户行级插件、分页插件、公共字段自动填充
 *
 * @author BlueWhale
 */
@AutoConfiguration
@Configuration
@MapperScan("com.bluewhale.**.mapper")
@EnableConfigurationProperties({TenantSqlProperties.class, DatabaseProperties.class})
public class MybatisPlusConfig {

    /**
     * 租户列名（与 Phase 1 的 RBAC 表及日志表保持一致）
     */
    private static final String TENANT_COLUMN = "tenant_id";

    /**
     * 分页、租户与乐观锁插件：租户插件须先于分页插件注册（官方推荐顺序）
     *
     * <p>分页方言由 {@code whale.db.type} 配置解析（REQ-ARCH-002 多数据库适配），
     * 未配置时默认 MYSQL，与历史版本行为一致。</p>
     *
     * <p>乐观锁插件只作用于标注 {@code @Version} 的实体（当前为 MES 生产工单），
     * 未标注 {@code @Version} 的实体行为不变。</p>
     *
     * @param tenantSqlProperties 租户 SQL 隔离配置
     * @param databaseProperties 数据库类型配置
     * @return MyBatis-Plus 插件集合
     */
    @Bean
    public MybatisPlusInterceptor mybatisPlusInterceptor(TenantSqlProperties tenantSqlProperties,
                                                         DatabaseProperties databaseProperties) {
        MybatisPlusInterceptor interceptor = new MybatisPlusInterceptor();
        if (tenantSqlProperties.isEnabled()) {
            interceptor.addInnerInterceptor(new TenantLineInnerInterceptor(
                    new ConfiguredTenantLineHandler(tenantSqlProperties.getIgnoreTables())));
        }
        interceptor.addInnerInterceptor(new PaginationInnerInterceptor(DbTypeParser.parse(databaseProperties.getType())));
        interceptor.addInnerInterceptor(new OptimisticLockerInnerInterceptor());
        return interceptor;
    }

    /**
     * 公共字段自动填充：insert 填充 createTime/updateTime，update 填充 updateTime
     */
    @Bean
    public MetaObjectHandler metaObjectHandler() {
        return new MetaObjectHandler() {

            @Override
            public void insertFill(MetaObject metaObject) {
                LocalDateTime now = LocalDateTime.now();
                strictInsertFill(metaObject, "createTime", LocalDateTime.class, now);
                strictInsertFill(metaObject, "updateTime", LocalDateTime.class, now);
            }

            @Override
            public void updateFill(MetaObject metaObject) {
                strictUpdateFill(metaObject, "updateTime", LocalDateTime.class, LocalDateTime.now());
            }
        };
    }

    /**
     * 基于忽略白名单的租户处理器。
     *
     * <p>默认对所有表追加 {@code tenant_id = ?} 条件；白名单内的平台共享表跳过。</p>
     *
     * <p><b>无租户上下文时是 fail-open</b>：{@link TenantContext#get()} 为空时
     * {@link #ignoreTable} 直接返回 {@code true}，SQL 里<b>不追加任何租户条件</b>——
     * 不是报错、也不是按「未知租户」过滤，而是原样扫全表。之所以不改成 fail-closed：
     * 登录、初始化、定时任务等大量链路在执行时确实没有租户上下文，改成抛异常会全线红灯。</p>
     *
     * <p>因此<b>不要把租户隔离寄托在插件上</b>：需要隔离的调用点必须显式带租户
     * （如 {@code MapFenceMapper#countByTenant}），或在服务层校验执行线程的租户与入参一致
     * （如 {@code MapOverviewStatsService#snapshot}）。插件在这里只是「有上下文时顺手加条件」，
     * 不承担隔离保证。</p>
     *
     * @author BlueWhale
     */
    private static final class ConfiguredTenantLineHandler implements TenantLineHandler {

        private final List<String> ignoreTables;

        /**
         * 构造租户处理器
         *
         * @param ignoreTables 不参与租户隔离的表名（大小写不敏感）
         */
        private ConfiguredTenantLineHandler(List<String> ignoreTables) {
            this.ignoreTables = ignoreTables == null ? List.of() : ignoreTables.stream()
                    .map(table -> table.toLowerCase(Locale.ROOT)).toList();
        }

        @Override
        public Expression getTenantId() {
            Long tenantId = TenantContext.get();
            // 这里的 null 兜底实际走不到：ignoreTable 在无上下文时已整表跳过。
            // 保留它是为了将来若改写 ignoreTable（例如只按白名单判断），不至于生成非法 SQL。
            return new LongValue(tenantId == null ? TenantContext.UNKNOWN_TENANT_ID : tenantId);
        }

        @Override
        public String getTenantIdColumn() {
            return TENANT_COLUMN;
        }

        @Override
        public boolean ignoreTable(String tableName) {
            if (tableName == null || TenantContext.get() == null) {
                return true;
            }
            return ignoreTables.contains(tableName.toLowerCase(Locale.ROOT));
        }
    }
}

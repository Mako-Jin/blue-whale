package com.bluewhale.bi.domain.query;

import com.bluewhale.bi.domain.model.BiDatasetField;
import com.bluewhale.bi.domain.model.BiDatasource;
import com.bluewhale.bi.domain.model.BiQueryResult;
import com.bluewhale.bi.domain.scope.BiScopeFilter;

import java.util.List;

/**
 * 只读查询引擎端口：测试连接、字段发现、预览取数。
 *
 * <p>实现方负责：服务端拼装 JDBC URL、只读会话、语句超时与行数上限、连接池按数据源缓存。
 * 应用层只传「已通过 {@code BiSqlGuard} 校验」的 SQL 与解密后的口令。</p>
 *
 * @author BlueWhale
 */
public interface BiQueryEngine {

    /**
     * 测试连接（不缓存连接池）。
     *
     * @param datasource 数据源配置
     * @param plainPassword 明文密码
     * @return 耗时（毫秒）
     * @throws com.bluewhale.common.core.exception.BizException 连接失败
     */
    long testConnection(BiDatasource datasource, String plainPassword);

    /**
     * 字段发现：{@code SELECT * FROM (<sql>) bi_ds LIMIT 0}，读 ResultSetMetaData。
     *
     * @param datasource 数据源配置
     * @param plainPassword 明文密码
     * @param sql 已校验的数据集 SQL
     * @return 字段列表（按结果集列顺序）
     * @throws com.bluewhale.common.core.exception.BizException 查询失败
     */
    List<BiDatasetField> discoverFields(BiDatasource datasource, String plainPassword, String sql);

    /**
     * 预览前 N 行：{@code SELECT * FROM (<sql>) bi_ds WHERE bi_ds.<tenantColumn> = ? [AND scope] LIMIT 50}。
     *
     * @param datasource 数据源配置
     * @param plainPassword 明文密码
     * @param sql 已校验的数据集 SQL
     * @param tenantColumn 租户列（必须已在结果列中出现）
     * @param tenantId 当前租户
     * @param scope 行级范围条件（无行级范围传 {@link BiScopeFilter#none()}）
     * @return 预览结果
     * @throws com.bluewhale.common.core.exception.BizException 查询失败
     */
    BiQueryResult preview(BiDatasource datasource, String plainPassword, String sql,
                          String tenantColumn, long tenantId, BiScopeFilter scope);

    /**
     * 执行编译后的只读查询（图表取数）。
     *
     * @param datasource 数据源配置
     * @param plainPassword 明文密码
     * @param sql 编译层产出的 SQL（仅含 {@code ?} 占位）
     * @param params 按顺序绑定的参数
     * @param maxRows 行数上限
     * @return 查询结果
     * @throws com.bluewhale.common.core.exception.BizException 查询失败
     */
    BiQueryResult query(BiDatasource datasource, String plainPassword, String sql,
                        List<Object> params, int maxRows);

    /**
     * 关闭并移除数据源连接池（数据源更新 / 删除后调用）。
     *
     * @param datasourceId 数据源主键
     */
    void evict(Long datasourceId);
}

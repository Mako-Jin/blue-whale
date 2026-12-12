package com.bluewhale.bi.application.support;

import com.bluewhale.bi.config.BiProperties;
import com.bluewhale.bi.domain.extract.BiExtractNames;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.model.BiDatasource;
import com.bluewhale.bi.domain.model.BiQueryResult;
import com.bluewhale.bi.domain.query.BiQueryEngine;
import com.bluewhale.bi.domain.query.BiWarehouseQueryEngine;
import com.bluewhale.bi.domain.scope.BiScopeFilter;
import com.bluewhale.bi.domain.security.BiSecretCipher;
import com.bluewhale.bi.domain.sql.BiSqlGuard;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.List;

/**
 * 取数路由：按数据集的取数模式选择执行引擎。
 *
 * <ul>
 *   <li>{@code DIRECT}：走业务库只读连接池，需要解密数据源口令；</li>
 *   <li>{@code EXTRACT}：走自有库（{@code bluewhale_bi}）宽表，无需业务库凭据。</li>
 * </ul>
 *
 * <p>把「用哪个引擎」收敛到一处，避免图表预览、大屏渲染、开放 API、数据集预览四处
 * 各写一份判断而漏掉某条链路（漏掉的表现是抽取数据集取到业务库实时数据，口径错但不报错）。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class BiQueryRouter {

    /** 预览固定上限（与 M0 预览一致） */
    private static final int PREVIEW_ROWS = 50;

    private final BiQueryEngine queryEngine;

    private final BiWarehouseQueryEngine warehouseQueryEngine;

    private final BiSecretCipher secretCipher;

    private final BiProperties properties;

    /**
     * 执行编译后的查询。
     *
     * @param dataset 数据集
     * @param datasource 数据集所属数据源（EXTRACT 模式仅用于存在性校验）
     * @param sql 编译后的 SQL
     * @param params 绑定参数
     * @param maxRows 行数上限
     * @return 查询结果
     */
    public BiQueryResult query(BiDataset dataset, BiDatasource datasource, String sql,
                               List<Object> params, int maxRows) {
        return query(dataset, datasource, sql, params, maxRows, false);
    }

    /**
     * 执行编译后的查询（可强制走自有库）。
     *
     * <p><b>命中预聚合时必须强制走自有库</b>：汇总表建在 {@code bluewhale_bi}，
     * 而数据集可能是 {@code DIRECT} 指向业务库；若仍按数据集模式路由，SQL 会打到业务库
     * 并报「表不存在」——这不是性能问题，是取数链路直接失败。</p>
     *
     * @param dataset 数据集
     * @param datasource 数据集所属数据源（EXTRACT 模式仅用于存在性校验）
     * @param sql 编译后的 SQL
     * @param params 绑定参数
     * @param maxRows 行数上限
     * @param warehouseOnly 是否强制走自有库（预聚合命中时为 {@code true}）
     * @return 查询结果
     */
    public BiQueryResult query(BiDataset dataset, BiDatasource datasource, String sql,
                               List<Object> params, int maxRows, boolean warehouseOnly) {
        if (warehouseOnly || (dataset != null && dataset.isExtract())) {
            return warehouseQueryEngine.query(sql, params, maxRows);
        }
        String password = secretCipher.decrypt(datasource.getPasswordCipher());
        return queryEngine.query(datasource, password, sql, params, maxRows);
    }

    /**
     * 数据集预览（强制租户条件，不追加行级范围）。
     *
     * @param dataset 数据集
     * @param datasource 数据源
     * @param tenantId 租户
     * @return 预览结果
     */
    public BiQueryResult preview(BiDataset dataset, BiDatasource datasource, long tenantId) {
        return preview(dataset, datasource, tenantId, BiScopeFilter.none());
    }

    /**
     * 数据集预览（强制租户条件 + 行级范围）。
     *
     * @param dataset 数据集
     * @param datasource 数据源
     * @param tenantId 租户
     * @param scope 行级范围条件（恒非空）
     * @return 预览结果
     */
    public BiQueryResult preview(BiDataset dataset, BiDatasource datasource, long tenantId,
                                 BiScopeFilter scope) {
        if (dataset == null || !dataset.isExtract()) {
            String password = secretCipher.decrypt(datasource.getPasswordCipher());
            return queryEngine.preview(datasource, password, dataset.getSqlText(),
                    dataset.getTenantColumn(), tenantId, scope);
        }
        String table = BiExtractNames.requireTable(dataset.getExtractTable());
        String tenantColumn = StringUtils.hasText(dataset.getTenantColumn())
                ? BiExtractNames.requireIdentifier(dataset.getTenantColumn(), "租户列")
                : BiSqlGuard.DEFAULT_TENANT_COLUMN;
        int limit = Math.min(PREVIEW_ROWS, Math.max(1, properties.getQuery().getMaxRows()));
        StringBuilder sql = new StringBuilder("SELECT * FROM `").append(table)
                .append("` bi_ds WHERE bi_ds.`").append(tenantColumn).append("` = ?");
        List<Object> params = new ArrayList<>();
        params.add(tenantId);
        scope.append(sql, params, "MYSQL");
        sql.append(" LIMIT ").append(limit);
        return warehouseQueryEngine.query(sql.toString(), params, limit);
    }
}

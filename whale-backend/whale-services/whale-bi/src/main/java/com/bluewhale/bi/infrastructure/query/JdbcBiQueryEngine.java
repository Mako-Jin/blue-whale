package com.bluewhale.bi.infrastructure.query;

import com.bluewhale.bi.config.BiProperties;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiDatasetField;
import com.bluewhale.bi.domain.model.BiDatasource;
import com.bluewhale.bi.domain.model.BiQueryColumn;
import com.bluewhale.bi.domain.model.BiQueryResult;
import com.bluewhale.bi.domain.model.DatasetFieldType;
import com.bluewhale.bi.domain.query.BiQueryEngine;
import com.bluewhale.bi.domain.scope.BiScopeFilter;
import com.bluewhale.bi.domain.sql.BiSqlGuard;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Types;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.regex.Pattern;

/**
 * 基于 JDBC 的只读查询引擎实现。
 *
 * <p>所有模板都由服务端拼装，只有租户值是绑定参数：</p>
 * <ul>
 *   <li>字段发现：{@code SELECT * FROM (<sql>) bi_ds LIMIT 0}；</li>
 *   <li>预览：{@code SELECT * FROM (<sql>) bi_ds WHERE bi_ds.<tenantColumn> = ? LIMIT 50}。</li>
 * </ul>
 *
 * <p>SQL 前后各留一个换行，避免数据集 SQL 末尾的行注释把包装用的右括号一起注掉。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class JdbcBiQueryEngine implements BiQueryEngine {

    /** 预览固定上限 */
    private static final int PREVIEW_ROWS = 50;

    /** 结果集列标签的合法标识符（用于拼接租户列） */
    private static final Pattern IDENTIFIER = Pattern.compile("^[A-Za-z_][A-Za-z0-9_]{0,63}$");

    /** 试连语句 */
    private static final String TEST_SQL = "SELECT 1";

    private final BiDataSourcePoolManager poolManager;

    private final BiJdbcUrlBuilder urlBuilder;

    private final BiProperties properties;

    @Override
    public long testConnection(BiDatasource datasource, String plainPassword) {
        String url = urlBuilder.build(datasource);
        long start = System.currentTimeMillis();
        try (Connection connection = DriverManager.getConnection(url, datasource.getUsername(), plainPassword)) {
            connection.setReadOnly(true);
            try (Statement statement = connection.createStatement()) {
                statement.setQueryTimeout(queryTimeoutSeconds());
                statement.execute(TEST_SQL);
            }
            return System.currentTimeMillis() - start;
        } catch (SQLException exception) {
            throw BiErrorCode.exception(BiErrorCode.DATASOURCE_CONNECT_FAILED, exception.getMessage());
        }
    }

    @Override
    public List<BiDatasetField> discoverFields(BiDatasource datasource, String plainPassword, String sql) {
        String wrapped = "SELECT * FROM (\n" + BiSqlGuard.stripTrailingSemicolon(sql) + "\n) bi_ds LIMIT 0";
        try (Connection connection = poolManager.obtain(datasource, plainPassword).getConnection();
             Statement statement = connection.createStatement()) {
            statement.setQueryTimeout(queryTimeoutSeconds());
            try (ResultSet resultSet = statement.executeQuery(wrapped)) {
                return readFields(resultSet.getMetaData());
            }
        } catch (SQLException exception) {
            throw BiErrorCode.exception(BiErrorCode.QUERY_FAILED, exception.getMessage());
        }
    }

    @Override
    public BiQueryResult preview(BiDatasource datasource, String plainPassword, String sql,
                                 String tenantColumn, long tenantId, BiScopeFilter scope) {
        String column = validateIdentifier(tenantColumn);
        int limit = previewLimit();
        StringBuilder wrapped = new StringBuilder("SELECT * FROM (\n")
                .append(BiSqlGuard.stripTrailingSemicolon(sql)).append("\n) bi_ds")
                .append(" WHERE bi_ds.").append(column).append(" = ?");
        List<Object> params = new ArrayList<>();
        params.add(tenantId);
        scope.append(wrapped, params, "MYSQL");
        wrapped.append(" LIMIT ").append(limit);
        long start = System.currentTimeMillis();
        try (Connection connection = poolManager.obtain(datasource, plainPassword).getConnection();
             PreparedStatement statement = connection.prepareStatement(wrapped.toString())) {
            statement.setQueryTimeout(queryTimeoutSeconds());
            bind(statement, params);
            try (ResultSet resultSet = statement.executeQuery()) {
                BiQueryResult result = new BiQueryResult();
                result.setColumns(readColumns(resultSet.getMetaData()));
                result.setRows(readRows(resultSet, limit));
                result.setCostMs(System.currentTimeMillis() - start);
                result.setTruncated(result.getRows().size() >= limit);
                return result;
            }
        } catch (SQLException exception) {
            throw BiErrorCode.exception(BiErrorCode.QUERY_FAILED, exception.getMessage());
        }
    }

    @Override
    public BiQueryResult query(BiDatasource datasource, String plainPassword, String sql,
                               List<Object> params, int maxRows) {
        int limit = Math.max(1, maxRows);
        long start = System.currentTimeMillis();
        try (Connection connection = poolManager.obtain(datasource, plainPassword).getConnection();
             PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setQueryTimeout(queryTimeoutSeconds());
            bind(statement, params);
            try (ResultSet resultSet = statement.executeQuery()) {
                BiQueryResult result = new BiQueryResult();
                result.setColumns(readColumns(resultSet.getMetaData()));
                result.setRows(readRows(resultSet, limit));
                result.setCostMs(System.currentTimeMillis() - start);
                result.setTruncated(result.getRows().size() >= limit);
                return result;
            }
        } catch (SQLException exception) {
            throw BiErrorCode.exception(BiErrorCode.QUERY_FAILED, exception.getMessage());
        }
    }

    @Override
    public void evict(Long datasourceId) {
        poolManager.evict(datasourceId);
    }

    /**
     * 按顺序绑定参数。
     *
     * @param statement 预编译语句
     * @param params 参数列表（可空）
     * @throws SQLException 绑定失败
     */
    private void bind(PreparedStatement statement, List<Object> params) throws SQLException {
        if (params == null) {
            return;
        }
        for (int index = 0; index < params.size(); index++) {
            Object value = params.get(index);
            if (value == null) {
                statement.setNull(index + 1, Types.NULL);
            } else {
                statement.setObject(index + 1, value);
            }
        }
    }

    /**
     * 计算预览行数上限。
     *
     * @return 不超过 50 且不超过配置上限的行数
     */
    private int previewLimit() {
        int configured = properties.getQuery().getMaxRows();
        int limit = Math.min(PREVIEW_ROWS, configured);
        return Math.max(1, limit);
    }

    /**
     * 计算语句超时秒数。
     *
     * @return 秒数（至少 1）
     */
    private int queryTimeoutSeconds() {
        long timeoutMs = properties.getQuery().getTimeoutMs();
        return Math.max(1, (int) Math.ceil(timeoutMs / 1000.0));
    }

    /**
     * 校验租户列标识符。
     *
     * @param tenantColumn 租户列
     * @return 校验后的租户列
     * @throws com.bluewhale.common.core.exception.BizException 非法标识符
     */
    private String validateIdentifier(String tenantColumn) {
        String column = tenantColumn == null || tenantColumn.isBlank()
                ? BiSqlGuard.DEFAULT_TENANT_COLUMN : tenantColumn.trim();
        if (!IDENTIFIER.matcher(column).matches()) {
            throw BiErrorCode.exception(BiErrorCode.DATASOURCE_CONFIG_INVALID, "租户列必须是合法标识符");
        }
        return column;
    }

    /**
     * 读取字段发现结果。
     *
     * @param metadata 结果集元数据
     * @return 字段列表
     * @throws SQLException 读取元数据失败
     */
    private List<BiDatasetField> readFields(ResultSetMetaData metadata) throws SQLException {
        int count = metadata.getColumnCount();
        List<BiDatasetField> fields = new ArrayList<>(count);
        for (int index = 1; index <= count; index++) {
            BiDatasetField field = new BiDatasetField();
            String label = columnLabel(metadata, index);
            field.setFieldKey(label);
            field.setFieldLabel(label);
            field.setSqlType(typeName(metadata, index));
            field.setFieldType(mapType(metadata.getColumnType(index)));
            field.setSensitive(false);
            field.setSortNo(index);
            fields.add(field);
        }
        return fields;
    }

    /**
     * 读取列定义。
     *
     * @param metadata 结果集元数据
     * @return 列定义列表
     * @throws SQLException 读取元数据失败
     */
    private List<BiQueryColumn> readColumns(ResultSetMetaData metadata) throws SQLException {
        int count = metadata.getColumnCount();
        List<BiQueryColumn> columns = new ArrayList<>(count);
        for (int index = 1; index <= count; index++) {
            String label = columnLabel(metadata, index);
            BiQueryColumn column = new BiQueryColumn();
            column.setKey(label);
            column.setLabel(label);
            column.setType(typeName(metadata, index));
            columns.add(column);
        }
        return columns;
    }

    /**
     * 读取行数据。
     *
     * @param resultSet 结果集
     * @param limit 行数上限
     * @return 行数据
     * @throws SQLException 读取失败
     */
    private List<List<Object>> readRows(ResultSet resultSet, int limit) throws SQLException {
        int count = resultSet.getMetaData().getColumnCount();
        List<List<Object>> rows = new ArrayList<>();
        while (rows.size() < limit && resultSet.next()) {
            List<Object> row = new ArrayList<>(count);
            for (int index = 1; index <= count; index++) {
                row.add(cellValue(resultSet.getObject(index)));
            }
            rows.add(row);
        }
        return rows;
    }

    /**
     * 取列标签（标签为空时回落到列名）。
     *
     * @param metadata 结果集元数据
     * @param index 列下标（从 1 开始）
     * @return 列标签
     * @throws SQLException 读取元数据失败
     */
    private String columnLabel(ResultSetMetaData metadata, int index) throws SQLException {
        String label = metadata.getColumnLabel(index);
        return label == null || label.isBlank() ? metadata.getColumnName(index) : label;
    }

    /**
     * 取列类型名（取不到时回落到逻辑角色名）。
     *
     * @param metadata 结果集元数据
     * @param index 列下标（从 1 开始）
     * @return 列类型名
     * @throws SQLException 读取元数据失败
     */
    private String typeName(ResultSetMetaData metadata, int index) throws SQLException {
        String typeName = metadata.getColumnTypeName(index);
        return typeName == null || typeName.isBlank()
                ? mapType(metadata.getColumnType(index)).name() : typeName;
    }

    /**
     * 单元格值转 JSON 可序列化类型。
     *
     * @param value 原始值
     * @return 转换后的值
     */
    private Object cellValue(Object value) {
        if (value instanceof byte[] bytes) {
            return Base64.getEncoder().encodeToString(bytes);
        }
        return value;
    }

    /**
     * JDBC 类型映射为字段类型。
     *
     * @param sqlType JDBC 类型
     * @return 字段类型
     */
    private DatasetFieldType mapType(int sqlType) {
        switch (sqlType) {
            case Types.TINYINT, Types.SMALLINT, Types.INTEGER, Types.BIGINT,
                 Types.FLOAT, Types.REAL, Types.DOUBLE, Types.NUMERIC, Types.DECIMAL:
                return DatasetFieldType.MEASURE;
            case Types.DATE, Types.TIME, Types.TIMESTAMP, Types.TIME_WITH_TIMEZONE,
                 Types.TIMESTAMP_WITH_TIMEZONE:
                return DatasetFieldType.TIME;
            default:
                return DatasetFieldType.DIMENSION;
        }
    }
}

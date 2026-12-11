package com.bluewhale.bi.infrastructure.query;

import com.bluewhale.bi.config.BiProperties;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiQueryColumn;
import com.bluewhale.bi.domain.model.BiQueryResult;
import com.bluewhale.bi.domain.query.BiWarehouseQueryEngine;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.sql.SQLException;
import java.sql.Types;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;

/**
 * 自有库只读查询引擎：{@code EXTRACT} 数据集与宽表预览走这里。
 *
 * <p>SQL 由 {@code BiChartQueryCompiler} 编译，参数全部 {@code ?} 绑定；连接取 BI 自己的
 * 数据源，不涉及业务库凭据，因此不设置会话只读（宽表写入走 {@code BiExtractStore}）。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class JdbcBiWarehouseQueryEngine implements BiWarehouseQueryEngine {

    private final DataSource dataSource;

    private final BiProperties properties;

    @Override
    public BiQueryResult query(String sql, List<Object> params, int maxRows) {
        int limit = Math.max(1, maxRows);
        long start = System.currentTimeMillis();
        try (Connection connection = dataSource.getConnection();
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
     * 计算语句超时秒数。
     *
     * @return 秒数（至少 1）
     */
    private int queryTimeoutSeconds() {
        long timeoutMs = properties.getQuery().getTimeoutMs();
        return Math.max(1, (int) Math.ceil(timeoutMs / 1000.0));
    }

    /**
     * 读取列定义。
     *
     * @param metadata 结果集元数据
     * @return 列定义
     * @throws SQLException 读取失败
     */
    private List<BiQueryColumn> readColumns(ResultSetMetaData metadata) throws SQLException {
        int count = metadata.getColumnCount();
        List<BiQueryColumn> columns = new ArrayList<>(count);
        for (int index = 1; index <= count; index++) {
            String label = metadata.getColumnLabel(index);
            String name = label == null || label.isBlank() ? metadata.getColumnName(index) : label;
            BiQueryColumn column = new BiQueryColumn();
            column.setKey(name);
            column.setLabel(name);
            column.setType(metadata.getColumnTypeName(index));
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
}

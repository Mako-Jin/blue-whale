package com.bluewhale.bi.infrastructure.preagg;

import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.preagg.AggColumn;
import com.bluewhale.bi.domain.preagg.BiPreAggregateNames;
import com.bluewhale.bi.domain.preagg.BiPreAggregateStore;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * 基于 JDBC 的预聚合汇总表存储（读写 {@code bluewhale_bi} 自有库）。
 *
 * <p>表名与列名在拼接前一律通过 {@link BiPreAggregateNames} 校验；列类型由固定白名单映射；
 * 刷新时的数据行全部走 {@link PreparedStatement} 绑定，不存在把源库数据拼进 SQL 的路径。</p>
 *
 * <p><b>刷新原子性</b>：删除本租户旧数据与写入新数据在同一事务内完成，避免刷新中途失败后
 * 汇总表空一段时间，导致大屏出现「突然没有数据」。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class JdbcBiPreAggregateStore implements BiPreAggregateStore {

    /** 单批写入条数上限 */
    private static final int MAX_WRITE_BATCH = 2000;

    private final DataSource dataSource;

    @Override
    public EnsureResult ensureTable(String table, String tenantColumn, List<AggColumn> columns) {
        String name = BiPreAggregateNames.requireTable(table);
        String tenant = BiPreAggregateNames.requireColumn(tenantColumn, "租户列");
        List<AggColumn> targets = columns == null ? List.of() : columns;
        Set<String> expected = new LinkedHashSet<>();
        expected.add(tenant.toLowerCase(Locale.ROOT));
        for (AggColumn column : targets) {
            expected.add(BiPreAggregateNames.requireColumn(column.key(), "列").toLowerCase(Locale.ROOT));
        }
        try (Connection connection = dataSource.getConnection()) {
            if (!exists(connection, name)) {
                createTable(connection, name, tenant, targets);
                return EnsureResult.CREATED;
            }
            if (!expected.equals(existingColumns(connection, name))) {
                dropTable(connection, name);
                createTable(connection, name, tenant, targets);
                return EnsureResult.REBUILT;
            }
            return EnsureResult.KEPT;
        } catch (SQLException exception) {
            throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_REFRESH_FAILED, exception.getMessage());
        }
    }

    @Override
    public int replace(String table, String tenantColumn, List<AggColumn> columns, long tenantId,
                       List<List<Object>> rows) {
        String name = BiPreAggregateNames.requireTable(table);
        String tenant = BiPreAggregateNames.requireColumn(tenantColumn, "租户列");
        List<AggColumn> targets = columns == null ? List.of() : columns;
        String deleteSql = "DELETE FROM " + quote(name) + " WHERE " + quote(tenant) + " = ?";
        String insertSql = insertSql(name, tenant, targets);
        try (Connection connection = dataSource.getConnection()) {
            boolean autoCommit = connection.getAutoCommit();
            connection.setAutoCommit(false);
            try {
                int deleted;
                try (PreparedStatement statement = connection.prepareStatement(deleteSql)) {
                    statement.setLong(1, tenantId);
                    deleted = statement.executeUpdate();
                }
                int written = insertRows(connection, insertSql, targets, tenantId, rows);
                connection.commit();
                return written;
            } catch (SQLException exception) {
                connection.rollback();
                throw exception;
            } finally {
                connection.setAutoCommit(autoCommit);
            }
        } catch (SQLException exception) {
            throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_REFRESH_FAILED, exception.getMessage());
        }
    }

    @Override
    public long countRows(String table, String tenantColumn, long tenantId) {
        String name = BiPreAggregateNames.requireTable(table);
        String tenant = BiPreAggregateNames.requireColumn(tenantColumn, "租户列");
        String sql = "SELECT COUNT(*) FROM " + quote(name) + " WHERE " + quote(tenant) + " = ?";
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setLong(1, tenantId);
            try (ResultSet resultSet = statement.executeQuery()) {
                return resultSet.next() ? resultSet.getLong(1) : 0L;
            }
        } catch (SQLException exception) {
            throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_REFRESH_FAILED, exception.getMessage());
        }
    }

    @Override
    public void dropTable(String table) {
        String name = BiPreAggregateNames.requireTable(table);
        try (Connection connection = dataSource.getConnection()) {
            dropTable(connection, name);
        } catch (SQLException exception) {
            throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_REFRESH_FAILED, exception.getMessage());
        }
    }

    /**
     * 构建插入语句（租户列 + 全部列）。
     *
     * @param table 表名
     * @param tenantColumn 租户列
     * @param columns 列定义
     * @return 插入 SQL
     */
    private String insertSql(String table, String tenantColumn, List<AggColumn> columns) {
        StringBuilder sql = new StringBuilder("INSERT INTO ").append(quote(table)).append(" (")
                .append(quote(tenantColumn));
        for (AggColumn column : columns) {
            sql.append(", ").append(quote(column.key()));
        }
        sql.append(") VALUES (?");
        for (int index = 0; index < columns.size(); index++) {
            sql.append(", ?");
        }
        return sql.append(')').toString();
    }

    /**
     * 批量写入数据行。
     *
     * @param connection 连接
     * @param sql 插入 SQL
     * @param columns 列定义
     * @param tenantId 租户
     * @param rows 数据行
     * @return 写入行数
     * @throws SQLException 写入失败
     */
    private int insertRows(Connection connection, String sql, List<AggColumn> columns, long tenantId,
                           List<List<Object>> rows) throws SQLException {
        if (rows == null || rows.isEmpty()) {
            return 0;
        }
        int written = 0;
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            int pending = 0;
            for (List<Object> row : rows) {
                statement.setLong(1, tenantId);
                for (int index = 0; index < columns.size(); index++) {
                    statement.setObject(index + 2, index < row.size() ? row.get(index) : null);
                }
                statement.addBatch();
                pending++;
                if (pending >= MAX_WRITE_BATCH) {
                    written += executeBatch(statement, pending);
                    pending = 0;
                }
            }
            if (pending > 0) {
                written += executeBatch(statement, pending);
            }
        }
        return written;
    }

    /**
     * 执行批处理并返回成功行数。
     *
     * @param statement 预编译语句
     * @param expected 本次批处理条数
     * @return 成功行数
     * @throws SQLException 执行失败
     */
    private int executeBatch(PreparedStatement statement, int expected) throws SQLException {
        int[] counts = statement.executeBatch();
        int success = 0;
        for (int count : counts) {
            if (count > 0) {
                success += count;
            } else if (count == Statement.SUCCESS_NO_INFO) {
                success++;
            }
        }
        return success == 0 ? expected : success;
    }

    /**
     * 判断汇总表是否已存在。
     *
     * @param connection 连接
     * @param table 表名
     * @return 存在返回 {@code true}
     * @throws SQLException 查询失败
     */
    private boolean exists(Connection connection, String table) throws SQLException {
        String sql = "SELECT COUNT(*) FROM information_schema.tables"
                + " WHERE table_schema = DATABASE() AND table_name = ?";
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, table);
            try (ResultSet resultSet = statement.executeQuery()) {
                return resultSet.next() && resultSet.getLong(1) > 0;
            }
        }
    }

    /**
     * 读取汇总表已有列名（小写）。
     *
     * @param connection 连接
     * @param table 表名
     * @return 列名集合
     * @throws SQLException 查询失败
     */
    private Set<String> existingColumns(Connection connection, String table) throws SQLException {
        String sql = "SELECT column_name FROM information_schema.columns"
                + " WHERE table_schema = DATABASE() AND table_name = ? ORDER BY ordinal_position";
        Set<String> columns = new LinkedHashSet<>();
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, table);
            try (ResultSet resultSet = statement.executeQuery()) {
                while (resultSet.next()) {
                    columns.add(resultSet.getString(1).toLowerCase(Locale.ROOT));
                }
            }
        }
        return columns;
    }

    /**
     * 创建汇总表。
     *
     * @param connection 连接
     * @param table 表名
     * @param tenantColumn 租户列
     * @param columns 列定义
     * @throws SQLException 建表失败
     */
    private void createTable(Connection connection, String table, String tenantColumn,
                             List<AggColumn> columns) throws SQLException {
        StringBuilder sql = new StringBuilder("CREATE TABLE ").append(quote(table)).append(" (\n");
        List<String> definitions = new ArrayList<>();
        definitions.add("  " + quote(tenantColumn) + " BIGINT DEFAULT NULL");
        for (AggColumn column : columns) {
            String key = BiPreAggregateNames.requireColumn(column.key(), "列");
            definitions.add("  " + quote(key) + " " + BiPreAggregateNames.measureColumnType(
                    column.agg(), column.sqlType()) + " DEFAULT NULL");
        }
        definitions.add("  KEY " + quote("idx_bi_agg_tenant") + " (" + quote(tenantColumn) + ")");
        sql.append(String.join(",\n", definitions));
        sql.append("\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");
        try (Statement statement = connection.createStatement()) {
            statement.execute(sql.toString());
        }
    }

    /**
     * 删除汇总表。
     *
     * @param connection 连接
     * @param table 表名
     * @throws SQLException 删除失败
     */
    private void dropTable(Connection connection, String table) throws SQLException {
        try (Statement statement = connection.createStatement()) {
            statement.execute("DROP TABLE IF EXISTS " + quote(table));
        }
    }

    /**
     * MySQL 反引号引用（标识符已通过白名单校验）。
     *
     * @param identifier 标识符
     * @return 引用后的标识符
     */
    private String quote(String identifier) {
        return '`' + identifier + '`';
    }
}

package com.bluewhale.bi.infrastructure.extract;

import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.extract.BiExtractNames;
import com.bluewhale.bi.domain.extract.BiExtractStore;
import com.bluewhale.bi.domain.model.BiDatasetField;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.math.BigDecimal;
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
 * 基于 JDBC 的抽取宽表存储（读写 {@code bluewhale_bi} 自有库）。
 *
 * <p>表名与列名在拼接前一律通过 {@link BiExtractNames} 校验；列类型由字符串白名单映射，
 * 数据值全部走 {@link PreparedStatement} 绑定，因此不存在把源库数据拼进 SQL 的路径。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class JdbcBiExtractStore implements BiExtractStore {

    /** 单批写入条数上限（一次 executeBatch 的最大行数） */
    private static final int MAX_WRITE_BATCH = 2000;

    private final DataSource dataSource;

    @Override
    public EnsureResult ensureTable(String table, List<BiDatasetField> fields, String tenantColumn,
                                    String watermarkField) {
        String name = BiExtractNames.requireTable(table);
        String tenant = BiExtractNames.requireIdentifier(tenantColumn, "租户列");
        List<BiDatasetField> columns = fields == null ? List.of() : fields;
        Set<String> expected = new LinkedHashSet<>();
        for (BiDatasetField field : columns) {
            expected.add(BiExtractNames.requireIdentifier(field.getFieldKey(), "字段")
                    .toLowerCase(Locale.ROOT));
        }
        if (!expected.contains(tenant.toLowerCase(Locale.ROOT))) {
            throw BiErrorCode.exception(BiErrorCode.EXTRACT_FIELD_INVALID,
                    "宽表必须包含租户列 " + tenant);
        }
        try (Connection connection = dataSource.getConnection()) {
            if (!exists(connection, name)) {
                createTable(connection, name, columns, tenant, watermarkField);
                return EnsureResult.CREATED;
            }
            if (!expected.equals(existingColumns(connection, name))) {
                dropTable(connection, name);
                createTable(connection, name, columns, tenant, watermarkField);
                return EnsureResult.REBUILT;
            }
            return EnsureResult.KEPT;
        } catch (SQLException exception) {
            throw BiErrorCode.exception(BiErrorCode.EXTRACT_RUN_FAILED, exception.getMessage());
        }
    }

    @Override
    public int deleteAll(String table, String tenantColumn, long tenantId) {
        String name = BiExtractNames.requireTable(table);
        String tenant = BiExtractNames.requireIdentifier(tenantColumn, "租户列");
        String sql = "DELETE FROM " + quote(name) + " WHERE " + quote(tenant) + " = ?";
        return executeUpdate(sql, tenantId);
    }

    @Override
    public int deleteSince(String table, String tenantColumn, long tenantId, String watermarkField,
                           String watermark) {
        String name = BiExtractNames.requireTable(table);
        String tenant = BiExtractNames.requireIdentifier(tenantColumn, "租户列");
        String watermarkColumn = BiExtractNames.requireIdentifier(watermarkField, "水位字段");
        String sql = "DELETE FROM " + quote(name) + " WHERE " + quote(tenant) + " = ? AND "
                + quote(watermarkColumn) + " >= ?";
        return executeUpdate(sql, tenantId, watermark);
    }

    @Override
    public int insertBatch(String table, List<BiDatasetField> fields, List<List<Object>> rows) {
        String name = BiExtractNames.requireTable(table);
        List<BiDatasetField> columns = fields == null ? List.of() : fields;
        if (columns.isEmpty() || rows == null || rows.isEmpty()) {
            return 0;
        }
        StringBuilder sql = new StringBuilder("INSERT INTO ").append(quote(name)).append(" (");
        for (int index = 0; index < columns.size(); index++) {
            if (index > 0) {
                sql.append(", ");
            }
            sql.append(quote(BiExtractNames.requireIdentifier(columns.get(index).getFieldKey(), "字段")));
        }
        sql.append(") VALUES (");
        for (int index = 0; index < columns.size(); index++) {
            sql.append(index == 0 ? "?" : ", ?");
        }
        sql.append(')');
        int written = 0;
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql.toString())) {
            int pending = 0;
            for (List<Object> row : rows) {
                for (int index = 0; index < columns.size(); index++) {
                    statement.setObject(index + 1, index < row.size() ? row.get(index) : null);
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
            return written;
        } catch (SQLException exception) {
            throw BiErrorCode.exception(BiErrorCode.EXTRACT_RUN_FAILED, exception.getMessage());
        }
    }

    @Override
    public long countRows(String table, String tenantColumn, long tenantId) {
        String name = BiExtractNames.requireTable(table);
        String tenant = BiExtractNames.requireIdentifier(tenantColumn, "租户列");
        String sql = "SELECT COUNT(*) FROM " + quote(name) + " WHERE " + quote(tenant) + " = ?";
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setLong(1, tenantId);
            try (ResultSet resultSet = statement.executeQuery()) {
                return resultSet.next() ? resultSet.getLong(1) : 0L;
            }
        } catch (SQLException exception) {
            throw BiErrorCode.exception(BiErrorCode.EXTRACT_RUN_FAILED, exception.getMessage());
        }
    }

    @Override
    public BigDecimal sumColumn(String table, String tenantColumn, long tenantId, String column) {
        String name = BiExtractNames.requireTable(table);
        String tenant = BiExtractNames.requireIdentifier(tenantColumn, "租户列");
        String target = BiExtractNames.requireIdentifier(column, "度量列");
        String sql = "SELECT SUM(" + quote(target) + ") FROM " + quote(name)
                + " WHERE " + quote(tenant) + " = ?";
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setLong(1, tenantId);
            try (ResultSet resultSet = statement.executeQuery()) {
                if (!resultSet.next()) {
                    return null;
                }
                BigDecimal value = resultSet.getBigDecimal(1);
                return resultSet.wasNull() ? null : value;
            }
        } catch (SQLException exception) {
            throw BiErrorCode.exception(BiErrorCode.EXTRACT_RUN_FAILED, exception.getMessage());
        }
    }

    @Override
    public void dropTable(String table) {
        String name = BiExtractNames.requireTable(table);
        try (Connection connection = dataSource.getConnection()) {
            dropTable(connection, name);
        } catch (SQLException exception) {
            throw BiErrorCode.exception(BiErrorCode.EXTRACT_RUN_FAILED, exception.getMessage());
        }
    }

    /**
     * 执行带参删除语句。
     *
     * @param sql 删除 SQL（已用校验后的标识符拼装）
     * @param params 绑定参数
     * @return 影响行数
     */
    private int executeUpdate(String sql, Object... params) {
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql)) {
            for (int index = 0; index < params.length; index++) {
                statement.setObject(index + 1, params[index]);
            }
            return statement.executeUpdate();
        } catch (SQLException exception) {
            throw BiErrorCode.exception(BiErrorCode.EXTRACT_RUN_FAILED, exception.getMessage());
        }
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
     * 判断宽表是否已存在。
     *
     * @param connection 连接
     * @param table 宽表名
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
     * 读取宽表已有列名（小写）。
     *
     * @param connection 连接
     * @param table 宽表名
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
     * 创建宽表。
     *
     * @param connection 连接
     * @param table 宽表名
     * @param fields 字段
     * @param tenantColumn 租户列
     * @param watermarkField 水位字段（可空）
     * @throws SQLException 建表失败
     */
    private void createTable(Connection connection, String table, List<BiDatasetField> fields,
                             String tenantColumn, String watermarkField) throws SQLException {
        StringBuilder sql = new StringBuilder("CREATE TABLE ").append(quote(table)).append(" (\n");
        List<String> definitions = new ArrayList<>();
        for (BiDatasetField field : fields) {
            String column = BiExtractNames.requireIdentifier(field.getFieldKey(), "字段");
            definitions.add("  " + quote(column) + " " + BiExtractNames.columnType(field.getSqlType())
                    + " DEFAULT NULL");
        }
        definitions.add("  KEY " + quote("idx_bi_ext_tenant") + " (" + quote(tenantColumn) + ")");
        if (watermarkField != null && !watermarkField.isBlank()) {
            definitions.add("  KEY " + quote("idx_bi_ext_watermark") + " ("
                    + quote(BiExtractNames.requireIdentifier(watermarkField, "水位字段")) + ")");
        }
        sql.append(String.join(",\n", definitions));
        sql.append("\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");
        try (Statement statement = connection.createStatement()) {
            statement.execute(sql.toString());
        }
    }

    /**
     * 删除宽表。
     *
     * @param connection 连接
     * @param table 宽表名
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

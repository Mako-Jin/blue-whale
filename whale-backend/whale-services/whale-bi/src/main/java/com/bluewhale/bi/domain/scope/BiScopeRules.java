package com.bluewhale.bi.domain.scope;

import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiDatasetField;

import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * 数据集行级范围契约：范围类型归一化与范围列校验。
 *
 * <p><b>为什么保存时就校验范围列</b>：{@code SELF}/{@code DEPT}/{@code CUSTOM} 的查询谓词
 * 直接落在数据集结果列上，若列不存在，查询运行期才报 SQL 错误；更糟的是若放行「声明 SELF
 * 但实际不过滤」，就出现「声明更严、实际更宽」的越权窗口。因此和租户列一样，
 * 在保存/刷新字段时强制结果列包含所声明的范围列。</p>
 *
 * <p>{@code CUSTOM} 的可见取值来自映射表 {@code bi_scope_member}，保存数据集时只校验
 * 范围列；映射维护与取数解析分别在 {@code BiScopeMemberService} 与 {@code BiScopeSupport}。</p>
 *
 * @author BlueWhale
 */
public final class BiScopeRules {

    /** 租户级范围（默认） */
    public static final String TENANT = "TENANT";

    /** 全量范围（平台级显式授权场景） */
    public static final String ALL = "ALL";

    /** 仅本人范围（范围列 = 用户 ID） */
    public static final String SELF = "SELF";

    /** 部门范围（范围列 = 部门 ID） */
    public static final String DEPT = "DEPT";

    /** 自定义映射范围（范围列取值由 {@code bi_scope_member} 按主体授权） */
    public static final String CUSTOM = "CUSTOM";

    /** 支持的范围类型 */
    private static final Set<String> SUPPORTED = Set.of(TENANT, ALL, SELF, DEPT, CUSTOM);

    /** 合法标识符 */
    private static final Pattern IDENTIFIER = Pattern.compile("^[A-Za-z_][A-Za-z0-9_]{0,63}$");

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private BiScopeRules() {
    }

    /**
     * 归一化范围类型：留空按 TENANT。
     *
     * @param value 原始范围类型
     * @return TENANT / ALL / SELF / DEPT / CUSTOM
     * @throws com.bluewhale.common.core.exception.BizException 类型不受支持
     */
    public static String normalizeScopeType(String value) {
        String normalized = value == null || value.isBlank()
                ? TENANT : value.trim().toUpperCase(Locale.ROOT);
        if (!SUPPORTED.contains(normalized)) {
            throw BiErrorCode.exception(BiErrorCode.SCOPE_TYPE_UNSUPPORTED, normalized);
        }
        return normalized;
    }

    /**
     * 是否行级范围（需要范围列）。
     *
     * @param scopeType 范围类型（可空）
     * @return SELF / DEPT / CUSTOM 返回 true
     */
    public static boolean isRowScoped(String scopeType) {
        String normalized = scopeType == null ? TENANT : scopeType.trim().toUpperCase(Locale.ROOT);
        return SELF.equals(normalized) || DEPT.equals(normalized) || CUSTOM.equals(normalized);
    }

    /**
     * 校验并归一化范围列。
     *
     * <p>{@code TENANT}/{@code ALL} 强制清空范围列，避免残留旧配置让后续查询误用；
     * {@code SELF}/{@code DEPT}/{@code CUSTOM} 必须给出合法标识符且命中字段发现结果。</p>
     *
     * @param scopeType 范围类型（已归一化）
     * @param scopeColumn 范围列（原始输入）
     * @param fields 字段发现结果
     * @return 归一化后的范围列；非行级范围返回 {@code null}
     * @throws com.bluewhale.common.core.exception.BizException 范围列缺失/非法/不在结果列内
     */
    public static String normalizeScopeColumn(String scopeType, String scopeColumn,
                                              List<BiDatasetField> fields) {
        String type = normalizeScopeType(scopeType);
        if (!isRowScoped(type)) {
            return null;
        }
        String column = scopeColumn == null ? "" : scopeColumn.trim();
        if (column.isEmpty()) {
            throw BiErrorCode.exception(BiErrorCode.SCOPE_COLUMN_REQUIRED, type);
        }
        if (!IDENTIFIER.matcher(column).matches()) {
            throw BiErrorCode.exception(BiErrorCode.SCOPE_COLUMN_INVALID, column);
        }
        String matched = matchKey(fields, column);
        if (matched == null) {
            throw BiErrorCode.exception(BiErrorCode.SCOPE_COLUMN_MISSING, column);
        }
        return matched;
    }

    /**
     * 在字段发现结果中查找列（大小写不敏感），返回字段自身的键作为归一化结果。
     *
     * @param fields 字段列表（可空）
     * @param column 列名
     * @return 命中的字段键；未命中返回 {@code null}
     */
    private static String matchKey(List<BiDatasetField> fields, String column) {
        if (fields == null) {
            return null;
        }
        for (BiDatasetField field : fields) {
            if (field.getFieldKey() != null && field.getFieldKey().equalsIgnoreCase(column)) {
                return field.getFieldKey();
            }
        }
        return null;
    }
}

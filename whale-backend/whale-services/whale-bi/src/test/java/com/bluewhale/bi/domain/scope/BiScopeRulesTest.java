package com.bluewhale.bi.domain.scope;

import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiDatasetField;
import com.bluewhale.common.core.exception.BizException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 数据集行级范围契约单测：范围类型归一化与范围列校验。
 *
 * @author BlueWhale
 */
class BiScopeRulesTest {

    @Test
    @DisplayName("范围类型留空按 TENANT，支持五种声明")
    void shouldNormalizeScopeType() {
        assertEquals(BiScopeRules.TENANT, BiScopeRules.normalizeScopeType(null));
        assertEquals(BiScopeRules.TENANT, BiScopeRules.normalizeScopeType("  "));
        assertEquals(BiScopeRules.ALL, BiScopeRules.normalizeScopeType("all"));
        assertEquals(BiScopeRules.SELF, BiScopeRules.normalizeScopeType("SELF"));
        assertEquals(BiScopeRules.DEPT, BiScopeRules.normalizeScopeType(" dept "));
        assertEquals(BiScopeRules.CUSTOM, BiScopeRules.normalizeScopeType("custom"));
    }

    @Test
    @DisplayName("未知范围类型按失败关闭拒绝")
    void shouldRejectUnsupportedScopeType() {
        BizException unknown = assertThrows(BizException.class,
                () -> BiScopeRules.normalizeScopeType("TEAM"));
        assertEquals(BiErrorCode.SCOPE_TYPE_UNSUPPORTED, unknown.getCode());
    }

    @Test
    @DisplayName("TENANT/ALL 强制清空范围列")
    void shouldClearScopeColumnForTenantScope() {
        assertNull(BiScopeRules.normalizeScopeColumn("TENANT", "owner_user_id", fields()));
        assertNull(BiScopeRules.normalizeScopeColumn("ALL", "dept_id", fields()));
    }

    @Test
    @DisplayName("SELF/DEPT/CUSTOM 必须声明合法且存在于结果列的范围列")
    void shouldValidateRowScopeColumn() {
        assertEquals("owner_user_id",
                BiScopeRules.normalizeScopeColumn("SELF", " OWNER_USER_ID ", fields()));
        assertEquals("dept_id", BiScopeRules.normalizeScopeColumn("DEPT", "dept_id", fields()));
        assertEquals("customer_id", BiScopeRules.normalizeScopeColumn("CUSTOM", "customer_id", fields()));

        BizException missing = assertThrows(BizException.class,
                () -> BiScopeRules.normalizeScopeColumn("SELF", " ", fields()));
        assertEquals(BiErrorCode.SCOPE_COLUMN_REQUIRED, missing.getCode());

        BizException illegal = assertThrows(BizException.class,
                () -> BiScopeRules.normalizeScopeColumn("SELF", "owner id", fields()));
        assertEquals(BiErrorCode.SCOPE_COLUMN_INVALID, illegal.getCode());

        BizException notInResult = assertThrows(BizException.class,
                () -> BiScopeRules.normalizeScopeColumn("DEPT", "org_id", fields()));
        assertEquals(BiErrorCode.SCOPE_COLUMN_MISSING, notInResult.getCode());
    }

    @Test
    @DisplayName("行级范围判定大小写不敏感")
    void shouldDetectRowScoped() {
        assertTrue(BiScopeRules.isRowScoped("self"));
        assertTrue(BiScopeRules.isRowScoped("DEPT"));
        assertTrue(BiScopeRules.isRowScoped("custom"));
        assertFalse(BiScopeRules.isRowScoped("TENANT"));
        assertFalse(BiScopeRules.isRowScoped(null));
    }

    /**
     * 构造字段发现结果。
     *
     * @return 字段列表
     */
    private List<BiDatasetField> fields() {
        return List.of(field("owner_user_id"), field("dept_id"), field("customer_id"), field("amount"));
    }

    /**
     * 构造单个字段。
     *
     * @param key 字段键
     * @return 字段
     */
    private BiDatasetField field(String key) {
        BiDatasetField field = new BiDatasetField();
        field.setFieldKey(key);
        return field;
    }
}

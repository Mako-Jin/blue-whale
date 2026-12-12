package com.bluewhale.bi.domain.scope;

import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.common.core.exception.BizException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 行级范围条件单测：SQL 片段、绑定顺序与失败关闭。
 *
 * @author BlueWhale
 */
class BiScopeFilterTest {

    @Test
    @DisplayName("空范围不追加任何片段与参数")
    void shouldAppendNothingForNone() {
        StringBuilder sql = new StringBuilder("WHERE bi_ds.`tenant_id` = ?");
        List<Object> params = new ArrayList<>();
        BiScopeFilter.none().append(sql, params, "MYSQL");

        assertEquals("WHERE bi_ds.`tenant_id` = ?", sql.toString());
        assertTrue(params.isEmpty());
        assertEquals("none", BiScopeFilter.none().digest());
    }

    @Test
    @DisplayName("SELF 范围渲染等值条件并绑定用户 ID")
    void shouldRenderEqualsScope() {
        StringBuilder sql = new StringBuilder("WHERE bi_ds.`tenant_id` = ?");
        List<Object> params = new ArrayList<>();
        BiScopeFilter.equals("owner_user_id", 77L).append(sql, params, "MYSQL");

        assertEquals("WHERE bi_ds.`tenant_id` = ? AND bi_ds.`owner_user_id` = ?", sql.toString());
        assertEquals(List.of(77L), params);
    }

    @Test
    @DisplayName("DEPT 范围渲染 IN 并保持值顺序")
    void shouldRenderInScope() {
        StringBuilder sql = new StringBuilder("WHERE bi_ds.`tenant_id` = ?");
        List<Object> params = new ArrayList<>();
        BiScopeFilter.in("dept_id", List.of(3L, 4L)).append(sql, params, "MYSQL");

        assertEquals("WHERE bi_ds.`tenant_id` = ? AND bi_ds.`dept_id` IN (?, ?)", sql.toString());
        assertEquals(List.of(3L, 4L), params);
    }

    @Test
    @DisplayName("空部门集合退化为恒假，不生成非法 IN ()")
    void shouldDenyOnEmptyIn() {
        StringBuilder sql = new StringBuilder("WHERE bi_ds.`tenant_id` = ?");
        List<Object> params = new ArrayList<>();
        BiScopeFilter filter = BiScopeFilter.in("dept_id", List.of());
        filter.append(sql, params, "MYSQL");

        assertTrue(filter.denies());
        assertEquals("WHERE bi_ds.`tenant_id` = ? AND 1 = 0", sql.toString());
        assertTrue(params.isEmpty());
    }

    @Test
    @DisplayName("非法范围列被拒绝")
    void shouldRejectIllegalColumn() {
        BizException exception = assertThrows(BizException.class,
                () -> BiScopeFilter.equals("owner_user_id; DROP TABLE bi_dataset", 1L));
        assertEquals(BiErrorCode.SCOPE_COLUMN_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("PostgreSQL 方言使用双引号引用范围列")
    void shouldQuoteByDialect() {
        StringBuilder sql = new StringBuilder("WHERE bi_ds.\"tenant_id\" = ?");
        List<Object> params = new ArrayList<>();
        BiScopeFilter.equals("owner_user_id", 5L).append(sql, params, "POSTGRESQL");

        assertEquals("WHERE bi_ds.\"tenant_id\" = ? AND bi_ds.\"owner_user_id\" = ?", sql.toString());
    }
}

package com.bluewhale.crm.common;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link CrmDataScope} 单元测试：层级归一化与部门判定。
 *
 * <p>重点覆盖两类容易出错的材料：auth 恒返回子树（所以 {@code DEPT} 必须收窄），
 * 以及用户没有部门归属时不能退化成「不过滤」。</p>
 *
 * @author BlueWhale
 */
@DisplayName("CrmDataScope 数据范围")
class CrmDataScopeTest {

    @Test
    @DisplayName("全量范围：无部门集合，all 为真")
    void allHasNoDept() {
        CrmDataScope scope = CrmDataScope.all(7L);

        assertEquals(CrmDataScope.Level.ALL, scope.getLevel());
        assertTrue(scope.all());
        assertTrue(scope.getDeptIds().isEmpty());
        assertFalse(scope.containsDept(10L));
    }

    @Test
    @DisplayName("本人范围：不含任何部门")
    void selfHasNoDept() {
        CrmDataScope scope = CrmDataScope.self(7L);

        assertEquals(CrmDataScope.Level.SELF, scope.getLevel());
        assertFalse(scope.all());
        assertTrue(scope.getDeptIds().isEmpty());
    }

    @Test
    @DisplayName("仅本部门：auth 返回的子树被收窄为本人部门")
    void deptKeepsOnlyOwnDept() {
        CrmDataScope scope = CrmDataScope.of(7L, 10L, List.of(10L, 11L, 12L), CrmDataScope.Level.DEPT);

        assertEquals(CrmDataScope.Level.DEPT, scope.getLevel());
        assertEquals(List.of(10L), List.copyOf(scope.getDeptIds()));
        assertFalse(scope.containsDept(11L));
    }

    @Test
    @DisplayName("本部门及下级：包含本人部门与全部下级")
    void deptAndChildKeepsSubtree() {
        CrmDataScope scope = CrmDataScope.of(7L, 10L, List.of(11L, 12L), CrmDataScope.Level.DEPT_AND_CHILD);

        assertEquals(3, scope.getDeptIds().size());
        assertTrue(scope.containsDept(10L));
        assertTrue(scope.containsDept(12L));
        assertFalse(scope.containsDept(99L));
    }

    @Test
    @DisplayName("无部门归属时退化为本人范围，而不是不过滤")
    void deptScopeWithoutDeptFallsBackToSelf() {
        CrmDataScope scope = CrmDataScope.of(7L, null, List.of(), CrmDataScope.Level.DEPT_AND_CHILD);

        assertEquals(CrmDataScope.Level.SELF, scope.getLevel());
        assertFalse(scope.all());
        assertTrue(scope.getDeptIds().isEmpty());
    }

    @Test
    @DisplayName("层级缺失按本人处理")
    void missingLevelFallsBackToSelf() {
        CrmDataScope scope = CrmDataScope.of(7L, 10L, List.of(10L), null);

        assertEquals(CrmDataScope.Level.SELF, scope.getLevel());
        assertTrue(scope.getDeptIds().isEmpty());
    }

    @Test
    @DisplayName("部门为空时 containsDept 恒为假")
    void nullDeptIsNeverContained() {
        CrmDataScope scope = CrmDataScope.of(7L, 10L, List.of(10L), CrmDataScope.Level.DEPT_AND_CHILD);

        assertFalse(scope.containsDept(null));
    }
}

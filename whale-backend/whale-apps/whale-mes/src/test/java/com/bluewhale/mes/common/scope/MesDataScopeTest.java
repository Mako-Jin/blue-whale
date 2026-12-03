package com.bluewhale.mes.common.scope;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * MES 数据范围归一化测试。
 *
 * <p>重点守住三条口径：全量不含部门、DEPT 必须收窄成单部门、
 * 没有部门归属时降级为「看不到车间数据」而不是「不过滤」。</p>
 *
 * @author BlueWhale
 */
class MesDataScopeTest {

    @Test
    @DisplayName("DEPT 层级只保留本人所属部门，忽略 auth 返回的子树")
    void deptLevelShouldNarrowToOwnDepartment() {
        MesDataScope scope = MesDataScope.of(9L, 100L, List.of(100L, 101L, 102L),
                MesDataScope.Level.DEPT);

        assertEquals(MesDataScope.Level.DEPT, scope.getLevel());
        assertEquals(List.of(100L), List.copyOf(scope.getDeptIds()));
        assertFalse(scope.all());
    }

    @Test
    @DisplayName("DEPT_AND_CHILD 合并子树并去重，且必定包含本人部门")
    void deptAndChildShouldMergeSubtree() {
        MesDataScope scope = MesDataScope.of(9L, 100L, List.of(101L, 101L, 102L),
                MesDataScope.Level.DEPT_AND_CHILD);

        assertEquals(MesDataScope.Level.DEPT_AND_CHILD, scope.getLevel());
        assertEquals(List.of(100L, 101L, 102L), List.copyOf(scope.getDeptIds()));
    }

    @Test
    @DisplayName("DEPT_AND_CHILD 但无部门归属时降级为本人范围")
    void deptAndChildWithoutDepartmentShouldDegradeToSelf() {
        MesDataScope scope = MesDataScope.of(9L, null, null, MesDataScope.Level.DEPT_AND_CHILD);

        assertEquals(MesDataScope.Level.SELF, scope.getLevel());
        assertTrue(scope.getDeptIds().isEmpty());
    }

    @Test
    @DisplayName("DEPT 但无部门归属时部门集合为空")
    void deptLevelWithoutDepartmentShouldBeEmpty() {
        MesDataScope scope = MesDataScope.of(9L, null, List.of(101L), MesDataScope.Level.DEPT);

        assertTrue(scope.getDeptIds().isEmpty());
        assertEquals(MesDataScope.Level.DEPT, scope.getLevel());
    }

    @Test
    @DisplayName("全量范围不携带部门，SELF 范围也不携带部门")
    void allAndSelfShouldNotCarryDepartment() {
        assertTrue(MesDataScope.all(9L).all());
        assertTrue(MesDataScope.all(9L).getDeptIds().isEmpty());
        assertFalse(MesDataScope.self(9L).all());
        assertTrue(MesDataScope.self(9L).getDeptIds().isEmpty());
    }

    @Test
    @DisplayName("层级为空时按本人处理，不放大权限")
    void nullLevelShouldFallBackToSelf() {
        MesDataScope scope = MesDataScope.of(9L, 100L, List.of(101L), null);

        assertEquals(MesDataScope.Level.SELF, scope.getLevel());
        assertTrue(scope.getDeptIds().isEmpty());
    }
}

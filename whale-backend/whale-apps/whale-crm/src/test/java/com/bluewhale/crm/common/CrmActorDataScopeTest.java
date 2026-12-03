package com.bluewhale.crm.common;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link CrmActor} 数据范围判定单元测试。
 *
 * <p>锁住三条口径：业务角色与 auth 的 {@code ALL} 取宽；没有范围材料时退回角色；
 * 越权判定同时认可「负责人是本人」与「归属部门在范围内」。</p>
 *
 * @author BlueWhale
 */
@DisplayName("CrmActor 数据范围判定")
class CrmActorDataScopeTest {

    @Test
    @DisplayName("无范围材料时沿用业务角色口径（销售主管看全量）")
    void roleWidensWithoutScope() {
        CrmActor actor = new CrmActor(7L, "alice", Set.of("crm_sales_manager"), Set.of());

        assertTrue(actor.allDataScope());
        assertTrue(actor.effectiveDataScope().all());
        assertTrue(actor.canAccess(99L, 99L));
    }

    @Test
    @DisplayName("auth 授予 ALL 时普通角色也看全量")
    void authAllWidensNormalRole() {
        CrmActor actor = new CrmActor(7L, "bob", Set.of("crm_sales"), Set.of(),
                CrmDataScope.all(7L));

        assertTrue(actor.allDataScope());
        assertTrue(actor.canAccess(99L, 99L));
    }

    @Test
    @DisplayName("业务角色与 ABAC 取宽：主管配 DEPT 不会被收窄")
    void managerNotNarrowedByDeptAttr() {
        CrmDataScope dept = CrmDataScope.of(7L, 10L, List.of(10L), CrmDataScope.Level.DEPT);
        CrmActor actor = new CrmActor(7L, "carol", Set.of("crm_sales_manager"), Set.of(), dept);

        assertTrue(actor.allDataScope());
    }

    @Test
    @DisplayName("部门范围：本人或本部门可见，部门外不可见")
    void deptScopeLimitsAccess() {
        CrmDataScope scope = CrmDataScope.of(7L, 10L, List.of(10L, 11L),
                CrmDataScope.Level.DEPT_AND_CHILD);
        CrmActor actor = new CrmActor(7L, "dave", Set.of("crm_sales"), Set.of(), scope);

        assertFalse(actor.allDataScope());
        assertTrue(actor.canAccess(8L, 11L));
        assertTrue(actor.canAccess(7L, 99L));
        assertFalse(actor.canAccess(8L, 99L));
        assertFalse(actor.canAccess(null, 99L));
    }

    @Test
    @DisplayName("未解析范围时生效范围退回本人（失败关闭）")
    void missingScopeFallsBackToSelf() {
        CrmActor actor = new CrmActor(7L, "erin", Set.of("crm_sales"), Set.of());

        assertNull(actor.getDataScope());
        assertEquals(CrmDataScope.Level.SELF, actor.effectiveDataScope().getLevel());
        assertFalse(actor.canAccess(8L, 10L));
    }

    @Test
    @DisplayName("匿名操作人不能访问任何归属数据")
    void anonymousCannotAccess() {
        CrmActor actor = CrmActor.anonymous();

        assertFalse(actor.canAccess(null, null));
        assertFalse(actor.canAccess(7L, 10L));
        assertEquals(CrmDataScope.Level.SELF, actor.effectiveDataScope().getLevel());
    }
}

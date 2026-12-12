package com.bluewhale.bi.application.support;

import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.repository.BiScopeMemberRepository;
import com.bluewhale.bi.domain.scope.BiScopeFilter;
import com.bluewhale.bi.domain.scope.BiScopeResolver;
import com.bluewhale.bi.domain.scope.BiUserScope;
import com.bluewhale.common.core.exception.BizException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

/**
 * 行级范围组合单测：数据集范围声明 × 用户数据范围。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class BiScopeSupportTest {

    /** 用户 ID */
    private static final long USER_ID = 77L;

    /** 数据集 ID */
    private static final long DATASET_ID = 1088L;

    @Mock
    private BiScopeMemberRepository memberRepository;

    @Test
    @DisplayName("TENANT 数据集不解析用户范围，也不追加条件")
    void shouldSkipTenantDatasetWithoutResolving() {
        BiScopeResolver exploding = userId -> {
            throw new AssertionError("TENANT 数据集不应调用 auth");
        };
        BiScopeSupport support = new BiScopeSupport(exploding, memberRepository);

        BiScopeFilter filter = support.filterOf(dataset("TENANT", null), USER_ID);

        assertEquals(BiScopeFilter.Kind.NONE, filter.getKind());
    }

    @Test
    @DisplayName("SELF 数据集按用户 ID 收窄，缺少身份失败关闭")
    void shouldFilterSelfDataset() {
        BiScopeSupport support = new BiScopeSupport(userId -> Optional.empty(), memberRepository);

        BiScopeFilter filter = support.filterOf(dataset("SELF", "owner_user_id"), USER_ID);
        assertEquals(BiScopeFilter.Kind.EQUALS, filter.getKind());
        assertEquals(List.of(USER_ID), filter.getValues());

        BizException exception = assertThrows(BizException.class,
                () -> support.filterOf(dataset("SELF", "owner_user_id"), null));
        assertEquals(BiErrorCode.SCOPE_IDENTITY_MISSING, exception.getCode());
    }

    @Test
    @DisplayName("DEPT 数据集：全量用户不过滤，部门用户按可见部门收窄")
    void shouldFilterDeptDatasetByUserScope() {
        BiScopeSupport allSupport = new BiScopeSupport(
                userId -> Optional.of(BiUserScope.all(userId)), memberRepository);
        assertEquals(BiScopeFilter.Kind.NONE,
                allSupport.filterOf(dataset("DEPT", "dept_id"), USER_ID).getKind());

        BiScopeSupport deptSupport = new BiScopeSupport(userId -> Optional.of(
                BiUserScope.of(userId, 3L, List.of(3L, 4L), BiUserScope.Level.DEPT)), memberRepository);
        BiScopeFilter dept = deptSupport.filterOf(dataset("DEPT", "dept_id"), USER_ID);
        assertEquals(BiScopeFilter.Kind.IN, dept.getKind());
        assertEquals(List.of(3L), dept.getValues());

        BiScopeSupport childSupport = new BiScopeSupport(userId -> Optional.of(
                BiUserScope.of(userId, 3L, List.of(3L, 4L), BiUserScope.Level.DEPT_AND_CHILD)),
                memberRepository);
        BiScopeFilter child = childSupport.filterOf(dataset("DEPT", "dept_id"), USER_ID);
        assertEquals(BiScopeFilter.Kind.IN, child.getKind());
        assertEquals(List.of(3L, 4L), child.getValues());
    }

    @Test
    @DisplayName("SELF 用户查 DEPT 数据集、无部门归属均恒假（不放大）")
    void shouldDenyWhenScopeCannotBeNarrowed() {
        BiScopeSupport selfSupport = new BiScopeSupport(
                userId -> Optional.of(BiUserScope.self(userId)), memberRepository);
        assertEquals(BiScopeFilter.Kind.DENY,
                selfSupport.filterOf(dataset("DEPT", "dept_id"), USER_ID).getKind());

        BiScopeSupport noDept = new BiScopeSupport(userId -> Optional.of(
                BiUserScope.of(userId, null, List.of(), BiUserScope.Level.DEPT)), memberRepository);
        assertEquals(BiScopeFilter.Kind.DENY,
                noDept.filterOf(dataset("DEPT", "dept_id"), USER_ID).getKind());
    }

    @Test
    @DisplayName("auth 解析失败与未声明范围列均失败关闭")
    void shouldFailClosedOnResolverError() {
        BiScopeSupport support = new BiScopeSupport(userId -> Optional.empty(), memberRepository);
        BizException resolveError = assertThrows(BizException.class,
                () -> support.filterOf(dataset("DEPT", "dept_id"), USER_ID));
        assertEquals(BiErrorCode.SCOPE_RESOLVE_FAILED, resolveError.getCode());

        BizException missingColumn = assertThrows(BizException.class,
                () -> support.filterOf(dataset("DEPT", null), USER_ID));
        assertEquals(BiErrorCode.SCOPE_COLUMN_REQUIRED, missingColumn.getCode());
    }

    @Test
    @DisplayName("CUSTOM 数据集：缺少身份或 auth 不可用按失败关闭")
    void shouldFailClosedOnCustomIdentityAndResolver() {
        BiScopeSupport support = new BiScopeSupport(
                userId -> Optional.of(BiUserScope.self(userId)), memberRepository);

        BizException missingIdentity = assertThrows(BizException.class,
                () -> support.filterOf(dataset("CUSTOM", "customer_id"), null));
        assertEquals(BiErrorCode.SCOPE_IDENTITY_MISSING, missingIdentity.getCode());

        BiScopeSupport unavailable = new BiScopeSupport(userId -> Optional.empty(), memberRepository);
        BizException resolveFailed = assertThrows(BizException.class,
                () -> unavailable.filterOf(dataset("CUSTOM", "customer_id"), USER_ID));
        assertEquals(BiErrorCode.SCOPE_RESOLVE_FAILED, resolveFailed.getCode());

        BizException missingColumn = assertThrows(BizException.class,
                () -> support.filterOf(dataset("CUSTOM", null), USER_ID));
        assertEquals(BiErrorCode.SCOPE_COLUMN_REQUIRED, missingColumn.getCode());
    }

    @Test
    @DisplayName("CUSTOM 数据集：ALL 用户不过滤，其余按映射值并集收窄")
    void shouldFilterCustomDatasetByMapping() {
        BiScopeSupport allSupport = new BiScopeSupport(
                userId -> Optional.of(BiUserScope.all(userId)), memberRepository);
        assertEquals(BiScopeFilter.Kind.NONE,
                allSupport.filterOf(dataset("CUSTOM", "customer_id"), USER_ID).getKind());

        when(memberRepository.listScopeValues(DATASET_ID, USER_ID, List.of()))
                .thenReturn(List.of("2001", "A-01", "2002"));
        BiScopeSupport selfSupport = new BiScopeSupport(
                userId -> Optional.of(BiUserScope.self(userId)), memberRepository);
        BiScopeFilter filter = selfSupport.filterOf(dataset("CUSTOM", "customer_id"), USER_ID);
        assertEquals(BiScopeFilter.Kind.IN, filter.getKind());
        assertEquals(List.of(2001L, "A-01", 2002L), filter.getValues());
    }

    @Test
    @DisplayName("CUSTOM 数据集：部门层级把可见部门并进映射查询")
    void shouldIncludeVisibleDeptsInCustomLookup() {
        when(memberRepository.listScopeValues(DATASET_ID, USER_ID, List.of(3L, 4L)))
                .thenReturn(List.of("2001"));
        BiScopeSupport support = new BiScopeSupport(userId -> Optional.of(
                BiUserScope.of(userId, 3L, List.of(3L, 4L), BiUserScope.Level.DEPT_AND_CHILD)),
                memberRepository);

        BiScopeFilter filter = support.filterOf(dataset("CUSTOM", "customer_id"), USER_ID);
        assertEquals(BiScopeFilter.Kind.IN, filter.getKind());
        assertEquals(List.of(2001L), filter.getValues());
    }

    @Test
    @DisplayName("CUSTOM 数据集：无任何映射时恒假，不放行全量")
    void shouldDenyCustomDatasetWithoutMapping() {
        when(memberRepository.listScopeValues(DATASET_ID, USER_ID, List.of())).thenReturn(List.of());
        BiScopeSupport support = new BiScopeSupport(
                userId -> Optional.of(BiUserScope.self(userId)), memberRepository);

        assertEquals(BiScopeFilter.Kind.DENY,
                support.filterOf(dataset("CUSTOM", "customer_id"), USER_ID).getKind());
    }

    /**
     * 构造数据集。
     *
     * @param scopeType 范围类型
     * @param scopeColumn 范围列
     * @return 数据集
     */
    private BiDataset dataset(String scopeType, String scopeColumn) {
        BiDataset dataset = new BiDataset();
        dataset.setId(DATASET_ID);
        dataset.setCode("sales_fact");
        dataset.setScopeType(scopeType);
        dataset.setScopeColumn(scopeColumn);
        return dataset;
    }
}

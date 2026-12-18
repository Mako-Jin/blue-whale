package com.bluewhale.auth.application.service.impl;

import com.bluewhale.auth.application.event.DomainEventPublisher;
import com.bluewhale.auth.application.model.command.SaveAbacPolicyCommand;
import com.bluewhale.auth.application.model.query.AbacPolicyPageQuery;
import com.bluewhale.auth.application.model.vo.AbacPolicySnapshotVO;
import com.bluewhale.auth.application.model.vo.AbacPolicyVO;
import com.bluewhale.auth.domain.aggregate.AbacPolicyAggregate;
import com.bluewhale.auth.domain.aggregate.ResourceAggregate;
import com.bluewhale.auth.domain.event.AbacPolicyDomainEvent;
import com.bluewhale.auth.domain.repository.AbacPolicyRepository;
import com.bluewhale.auth.domain.repository.ResourceRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link AbacPolicyAppServiceImpl} 单元测试：策略 CRUD 校验、事件发布与按服务快照裁剪。
 *
 * @author BlueWhale
 */
class AbacPolicyAppServiceImplTest {

    private final AbacPolicyRepository policyRepository = mock(AbacPolicyRepository.class);
    private final ResourceRepository resourceRepository = mock(ResourceRepository.class);
    private final DomainEventPublisher domainEventPublisher = mock(DomainEventPublisher.class);

    private AbacPolicyAppServiceImpl service() {
        return new AbacPolicyAppServiceImpl(policyRepository, resourceRepository, domainEventPublisher);
    }

    private static SaveAbacPolicyCommand command(String code) {
        return new SaveAbacPolicyCommand(code, "客户读取", "data:crm:customer", "READ", "ROLE",
                "tenant_admin", "ALLOW", null, 100, null, "试点");
    }

    private static AbacPolicyAggregate policy(String code, String pattern) {
        return AbacPolicyAggregate.reconstitute(1L, code, "策略", pattern, "READ", "ROLE",
                "tenant_admin", "ALLOW", null, 100, 1, null, null, null);
    }

    private static ResourceAggregate dataResource(String key, String type) {
        return ResourceAggregate.reconstitute(10L, key, type, type.equals("FIELD") ? "data:crm:customer" : null,
                "whale-crm", null, null, "客户", ResourceAggregate.SOURCE_MANIFEST, ResourceAggregate.ACCESS_ABAC,
                ResourceAggregate.VISIBILITY_INTERNAL, 1, null, null, null, null, List.of());
    }

    @Test
    @DisplayName("create：策略编码重复拒绝；正常保存并发布 CREATED 事件")
    void shouldCreateAndPublish() {
        when(policyRepository.existsByCode("p1", null)).thenReturn(true);
        assertThrows(BizException.class, () -> service().create(command("p1")));

        when(policyRepository.existsByCode("p2", null)).thenReturn(false);
        when(policyRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        AbacPolicyVO vo = service().create(command("p2"));

        assertEquals("p2", vo.policyCode());
        assertEquals("ALLOW", vo.effect());
        verify(domainEventPublisher).publish(any(AbacPolicyDomainEvent.class));
    }

    @Test
    @DisplayName("create：编码为空直接拒绝")
    void shouldRejectBlankCode() {
        assertThrows(BizException.class, () -> service().create(command(" ")));
    }

    @Test
    @DisplayName("update：不存在抛 NOT_FOUND；存在则更新并发布事件")
    void shouldUpdateOrRejectMissing() {
        when(policyRepository.findById(9L)).thenReturn(Optional.empty());
        assertThrows(BizException.class, () -> service().update(9L, command("p1")));

        when(policyRepository.findById(1L)).thenReturn(Optional.of(policy("p1", "data:crm:customer")));
        when(policyRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        AbacPolicyVO vo = service().update(1L, command("p1"));

        assertEquals("客户读取", vo.policyName());
        verify(domainEventPublisher).publish(any(AbacPolicyDomainEvent.class));
    }

    @Test
    @DisplayName("delete：逻辑删除并发布事件")
    void shouldDelete() {
        when(policyRepository.findById(1L)).thenReturn(Optional.of(policy("p1", "data:crm:customer")));

        service().delete(1L);

        verify(policyRepository).deleteById(1L);
        verify(domainEventPublisher).publish(any(AbacPolicyDomainEvent.class));
    }

    @Test
    @DisplayName("page：透传过滤条件并映射分页结果")
    void shouldPage() {
        when(policyRepository.page(1L, 20L, "客户", "ROLE", "ALLOW", 1))
                .thenReturn(new AbacPolicyRepository.PolicyPage(
                        List.of(policy("p1", "data:crm:customer")), 1L));

        PageResult<AbacPolicyVO> page = service().page(new AbacPolicyPageQuery(1, 20, "客户", "ROLE", "ALLOW", 1));

        assertEquals(1, page.getTotal());
        assertEquals("p1", page.getRecords().get(0).policyCode());
    }

    @Test
    @DisplayName("snapshot：按服务已登记数据资源裁剪策略（精确/前缀通配命中，无关模式排除）")
    void shouldFilterSnapshotByServiceDataResources() {
        when(resourceRepository.findEnabledByService("whale-crm")).thenReturn(List.of(
                dataResource("data:crm:customer", "DATA_OBJECT"),
                dataResource("data:crm:customer:taxNo", "FIELD")));
        when(policyRepository.listEnabled()).thenReturn(List.of(
                policy("p_exact", "data:crm:customer"),
                policy("p_prefix", "data:crm:*"),
                policy("p_other", "data:erp:order")));

        List<AbacPolicySnapshotVO> snapshot = service().snapshot("whale-crm");

        assertEquals(2, snapshot.size());
        assertTrue(snapshot.stream().anyMatch(v -> "p_exact".equals(v.policyCode())));
        assertTrue(snapshot.stream().anyMatch(v -> "p_prefix".equals(v.policyCode())));
    }

    @Test
    @DisplayName("snapshot：服务没有数据资源或服务名为空时返回空列表")
    void shouldReturnEmptySnapshotWhenNoDataResources() {
        when(resourceRepository.findEnabledByService("whale-oa")).thenReturn(List.of());
        assertTrue(service().snapshot("whale-oa").isEmpty());
        assertTrue(service().snapshot(" ").isEmpty());
    }
}

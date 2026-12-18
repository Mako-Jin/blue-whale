package com.bluewhale.auth.domain.aggregate;

import com.bluewhale.common.domain.exception.DomainException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link AbacPolicyAggregate} 核心不变量单元测试（ABAC-M1）。
 *
 * @author BlueWhale
 */
class AbacPolicyAggregateTest {

    @Test
    @DisplayName("新建策略：默认启用、优先级 100、效果归一化大写")
    void shouldCreateWithDefaults() {
        AbacPolicyAggregate policy = AbacPolicyAggregate.create("p1", "客户读取", "data:crm:customer",
                "read", "role", "tenant_admin", "allow", null, null, null);

        assertThat(policy.isEnabled()).isTrue();
        assertThat(policy.getPriority()).isEqualTo(100);
        assertThat(policy.getAction()).isEqualTo("READ");
        assertThat(policy.getSubjectType()).isEqualTo("ROLE");
        assertThat(policy.getEffect()).isEqualTo("ALLOW");
        assertThat(policy.isDeny()).isFalse();
        assertThat(policy.getConditionJson()).isNull();
    }

    @Test
    @DisplayName("拒绝空编码/名称、非法资源模式、非法主体/效果、负优先级与非法状态")
    void shouldRejectInvalidFields() {
        assertThrows(DomainException.class, () -> AbacPolicyAggregate.create(" ", "名称", "data:crm:customer",
                "READ", "ROLE", "tenant_admin", "ALLOW", null, 100, null));
        assertThrows(DomainException.class, () -> AbacPolicyAggregate.create("p1", " ", "data:crm:customer",
                "READ", "ROLE", "tenant_admin", "ALLOW", null, 100, null));
        assertThrows(DomainException.class, () -> AbacPolicyAggregate.create("p1", "名称", "crm:customer",
                "READ", "ROLE", "tenant_admin", "ALLOW", null, 100, null));
        assertThrows(DomainException.class, () -> AbacPolicyAggregate.create("p1", "名称", "data:crm:customer",
                "READ", "TEAM", "tenant_admin", "ALLOW", null, 100, null));
        assertThrows(DomainException.class, () -> AbacPolicyAggregate.create("p1", "名称", "data:crm:customer",
                "READ", "ROLE", " ", "ALLOW", null, 100, null));
        assertThrows(DomainException.class, () -> AbacPolicyAggregate.create("p1", "名称", "data:crm:customer",
                "READ", "ROLE", "tenant_admin", "MAYBE", null, 100, null));
        assertThrows(DomainException.class, () -> AbacPolicyAggregate.create("p1", "名称", "data:crm:customer",
                "READ", "ROLE", "tenant_admin", "ALLOW", null, -1, null));
        assertThrows(DomainException.class, () -> AbacPolicyAggregate.reconstitute(1L, "p1", "名称",
                "data:crm:customer", "READ", "ROLE", "tenant_admin", "ALLOW", null, 100, 9, null, null, null));
    }

    @Test
    @DisplayName("通配模式 * 与 data: 前缀模式合法")
    void shouldAcceptWildcardAndDataPrefix() {
        AbacPolicyAggregate wildcard = AbacPolicyAggregate.create("p1", "全部", "*", "*", "ALL", "*",
                "ALLOW", null, 10, null);
        AbacPolicyAggregate prefix = AbacPolicyAggregate.create("p2", "CRM", "data:crm:*", "READ", "ROLE",
                "crm_admin", "DENY", null, 20, null);

        assertThat(wildcard.getResourcePattern()).isEqualTo("*");
        assertThat(prefix.isDeny()).isTrue();
    }

    @Test
    @DisplayName("更新规则整体替换并归一化，状态切换生效")
    void shouldUpdateRuleAndStatus() {
        AbacPolicyAggregate policy = AbacPolicyAggregate.create("p1", "名称", "data:crm:customer",
                "READ", "ROLE", "tenant_admin", "ALLOW", null, 100, "初始");

        policy.updateRule("新名称", "data:crm:customer:taxNo", "export", "user", "42", "deny",
                "{\"mask\":\"***\"}", 5, "更新");

        assertThat(policy.getPolicyName()).isEqualTo("新名称");
        assertThat(policy.getResourcePattern()).isEqualTo("data:crm:customer:taxNo");
        assertThat(policy.getAction()).isEqualTo("EXPORT");
        assertThat(policy.getSubjectType()).isEqualTo("USER");
        assertThat(policy.getSubjectValue()).isEqualTo("42");
        assertThat(policy.getEffect()).isEqualTo("DENY");
        assertThat(policy.getConditionJson()).isEqualTo("{\"mask\":\"***\"}");
        assertThat(policy.getPriority()).isEqualTo(5);
        assertThat(policy.getDescription()).isEqualTo("更新");

        policy.changeStatus(AbacPolicyAggregate.STATUS_DISABLED);
        assertThat(policy.isEnabled()).isFalse();
        assertThrows(DomainException.class, () -> policy.changeStatus(3));
    }
}

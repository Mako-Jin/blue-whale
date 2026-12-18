package com.bluewhale.common.security.abac;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * {@link AbacPolicyRule} 单测：资源模式、动作、主体匹配口径。
 *
 * @author BlueWhale
 */
class AbacPolicyRuleTest {

    private static AbacUserContext user(String userId, Set<String> roles, String deptId) {
        return new AbacUserContext(userId, roles, deptId, "1");
    }

    private static AbacPolicyRule rule(String pattern, String action, String subjectType, String subjectValue,
                                       String effect) {
        return new AbacPolicyRule("p1", pattern, action, subjectType, subjectValue, effect, 100, null);
    }

    @Test
    @DisplayName("资源模式：* 全匹配 / 尾部 * 前缀匹配 / 精确匹配 / 空模式不匹配")
    void shouldMatchResourcePattern() {
        assertThat(AbacPolicyRule.matchesPattern("*", "data:crm:customer")).isTrue();
        assertThat(AbacPolicyRule.matchesPattern("data:crm:*", "data:crm:customer")).isTrue();
        assertThat(AbacPolicyRule.matchesPattern("data:crm:*", "data:map:fence")).isFalse();
        assertThat(AbacPolicyRule.matchesPattern("data:crm:customer", "data:crm:customer")).isTrue();
        assertThat(AbacPolicyRule.matchesPattern("data:crm:customer", "data:crm:customer:taxNo")).isFalse();
        assertThat(AbacPolicyRule.matchesPattern("  ", "data:crm:customer")).isFalse();
        assertThat(AbacPolicyRule.matchesPattern(null, "data:crm:customer")).isFalse();
        assertThat(AbacPolicyRule.matchesPattern("data:crm:*", null)).isFalse();
    }

    @Test
    @DisplayName("动作匹配：* 通配、忽略大小写、不匹配其它动作")
    void shouldMatchAction() {
        AbacUserContext admin = user("u1", Set.of("crm_admin"), null);
        assertThat(rule("data:crm:customer", "*", "ROLE", "crm_admin", "ALLOW")
                .matches("data:crm:customer", "DELETE", admin)).isTrue();
        assertThat(rule("data:crm:customer", "read", "ROLE", "crm_admin", "ALLOW")
                .matches("data:crm:customer", "READ", admin)).isTrue();
        assertThat(rule("data:crm:customer", "UPDATE", "ROLE", "crm_admin", "ALLOW")
                .matches("data:crm:customer", "READ", admin)).isFalse();
    }

    @Test
    @DisplayName("主体匹配：USER / ROLE / DEPT / ALL 与 * 通配")
    void shouldMatchSubject() {
        AbacUserContext sales = user("u1", Set.of("crm_sales_manager"), "10");
        assertThat(rule("data:crm:customer", "READ", "USER", "u1", "ALLOW")
                .matches("data:crm:customer", "READ", sales)).isTrue();
        assertThat(rule("data:crm:customer", "READ", "USER", "u2", "ALLOW")
                .matches("data:crm:customer", "READ", sales)).isFalse();
        assertThat(rule("data:crm:customer", "READ", "USER", "*", "ALLOW")
                .matches("data:crm:customer", "READ", sales)).isTrue();
        assertThat(rule("data:crm:customer", "READ", "ROLE", "crm_sales_manager", "ALLOW")
                .matches("data:crm:customer", "READ", sales)).isTrue();
        assertThat(rule("data:crm:customer", "READ", "ROLE", "crm_admin", "ALLOW")
                .matches("data:crm:customer", "READ", sales)).isFalse();
        assertThat(rule("data:crm:customer", "READ", "DEPT", "10", "ALLOW")
                .matches("data:crm:customer", "READ", sales)).isTrue();
        assertThat(rule("data:crm:customer", "READ", "DEPT", "11", "ALLOW")
                .matches("data:crm:customer", "READ", sales)).isFalse();
        assertThat(rule("data:crm:customer", "READ", "ALL", "*", "ALLOW")
                .matches("data:crm:customer", "READ", sales)).isTrue();
        // 未登录主体（无 userId）ALL 不命中
        AbacUserContext anonymous = user(null, Set.of("crm_admin"), null);
        assertThat(rule("data:crm:customer", "READ", "ALL", "*", "ALLOW")
                .matches("data:crm:customer", "READ", anonymous)).isFalse();
        assertThat(rule("data:crm:customer", "READ", "ROLE", "crm_admin", "ALLOW")
                .matches("data:crm:customer", "READ", anonymous)).isTrue();
        // 空主体 / 未知主体类型不命中
        assertThat(rule("data:crm:customer", "READ", "ALL", "*", "ALLOW")
                .matches("data:crm:customer", "READ", null)).isFalse();
        assertThat(rule("data:crm:customer", "READ", "TEAM", "x", "ALLOW")
                .matches("data:crm:customer", "READ", sales)).isFalse();
    }

    @Test
    @DisplayName("isDeny 忽略大小写识别 DENY 策略")
    void shouldDetectDenyEffect() {
        assertThat(rule("data:crm:customer", "READ", "ROLE", "x", "DENY").isDeny()).isTrue();
        assertThat(rule("data:crm:customer", "READ", "ROLE", "x", "deny").isDeny()).isTrue();
        assertThat(rule("data:crm:customer", "READ", "ROLE", "x", "ALLOW").isDeny()).isFalse();
    }
}

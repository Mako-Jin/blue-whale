package com.bluewhale.common.security.abac;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * {@link AbacRowCondition} 单测：占位符解析、操作符白名单、字面量转义与非法条件处理。
 *
 * @author BlueWhale
 */
class AbacRowConditionTest {

    private static AbacUserContext user(String userId, String deptId, String tenantId) {
        return new AbacUserContext(userId, Set.of("crm_sales"), deptId, tenantId);
    }

    @Test
    @DisplayName("EQ / NE 占位符：数字取值按数字输出，列前缀生效")
    void shouldResolveEqAndNePlaceholders() {
        AbacUserContext user = user("42", "5", "1");

        AbacRowCondition.Result eq = AbacRowCondition.resolve(
                "{\"field\":\"owner_id\",\"op\":\"EQ\",\"value\":\"$user.userId\"}", "t.", user);
        assertThat(eq.satisfied()).isTrue();
        assertThat(eq.predicate()).isEqualTo("t.owner_id = 42");

        AbacRowCondition.Result ne = AbacRowCondition.resolve(
                "{\"field\":\"dept_id\",\"op\":\"NE\",\"value\":\"$user.deptId\"}", "", user);
        assertThat(ne.satisfied()).isTrue();
        assertThat(ne.predicate()).isEqualTo("dept_id <> 5");
    }

    @Test
    @DisplayName("IN 支持数组与单值，混合占位符与字面量")
    void shouldResolveInValues() {
        AbacUserContext user = user("42", "5", "1");

        AbacRowCondition.Result in = AbacRowCondition.resolve(
                "{\"field\":\"dept_id\",\"op\":\"IN\",\"value\":[\"$user.deptId\",7,\"9\"]}", "", user);
        assertThat(in.satisfied()).isTrue();
        assertThat(in.predicate()).isEqualTo("dept_id IN (5, 7, '9')");

        AbacRowCondition.Result single = AbacRowCondition.resolve(
                "{\"field\":\"tenant_id\",\"op\":\"IN\",\"value\":\"$user.tenantId\"}", "t.", user);
        assertThat(single.satisfied()).isTrue();
        assertThat(single.predicate()).isEqualTo("t.tenant_id IN (1)");
    }

    @Test
    @DisplayName("字符串字面量转义单引号与反斜杠")
    void shouldEscapeStringLiterals() {
        AbacRowCondition.Result result = AbacRowCondition.resolve(
                "{\"field\":\"name\",\"op\":\"EQ\",\"value\":\"O'Reilly\\\\x\"}", "", user("1", null, "1"));

        assertThat(result.satisfied()).isTrue();
        assertThat(result.predicate()).isEqualTo("name = 'O''Reilly\\\\x'");
    }

    @Test
    @DisplayName("非法字段 / 操作符 / 缺失占位符 / 非对象 JSON 均视为不成立")
    void shouldRejectInvalidConditions() {
        AbacUserContext user = user("42", null, "1");

        assertThat(AbacRowCondition.resolve("{\"field\":\"owner_id;drop\",\"op\":\"EQ\",\"value\":1}",
                "", user).satisfied()).isFalse();
        assertThat(AbacRowCondition.resolve("{\"field\":\"owner_id\",\"op\":\"LIKE\",\"value\":\"x\"}",
                "", user).satisfied()).isFalse();
        assertThat(AbacRowCondition.resolve("{\"field\":\"dept_id\",\"op\":\"EQ\",\"value\":\"$user.deptId\"}",
                "", user).satisfied()).isFalse();
        assertThat(AbacRowCondition.resolve("{\"field\":\"owner_id\",\"op\":\"EQ\",\"value\":\"$user.unknown\"}",
                "", user).satisfied()).isFalse();
        assertThat(AbacRowCondition.resolve("not-json", "", user).satisfied()).isFalse();
        assertThat(AbacRowCondition.resolve("[1,2]", "", user).satisfied()).isFalse();
        assertThat(AbacRowCondition.resolve("{\"field\":\"owner_id\",\"op\":\"EQ\",\"value\":null}",
                "", user).satisfied()).isFalse();
        assertThat(AbacRowCondition.resolve("{\"field\":\"owner_id\",\"op\":\"IN\",\"value\":[]}",
                "", user).satisfied()).isFalse();
        assertThat(AbacRowCondition.resolve("  ", "", user).satisfied()).isFalse();
    }
}

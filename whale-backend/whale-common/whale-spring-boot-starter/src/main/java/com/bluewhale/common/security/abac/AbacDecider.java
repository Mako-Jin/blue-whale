package com.bluewhale.common.security.abac;

import io.micrometer.core.instrument.MeterRegistry;
import lombok.extern.slf4j.Slf4j;

import java.util.List;

/**
 * 数据策略判定器（ABAC-M1 对象级 / M2 字段级）：按本地策略快照做判权。
 *
 * <p>对象级判定顺序：① 角色含 {@code super_admin} → 放行；② 快照从未加载成功 → 拒绝（no-snapshot，
 * fail-closed）；③ 命中任意 DENY 策略 → 拒绝（DENY 优先）；④ 命中任意 ALLOW 策略 → 放行；
 * ⑤ 无策略命中 → 拒绝（default-deny，对象级必须显式放行）。</p>
 *
 * <p>字段级判定（{@link #decideField}）顺序：① 无 HTTP 主体上下文 → 原样（不脱敏）；② {@code super_admin}
 * → 原样；③ 快照未加载 → 敏感字段脱敏、非敏感原样（fail-closed）；④ 命中 DENY → 脱敏；⑤ 命中 ALLOW
 * → 原样（白名单式开放）；⑥ 无策略命中 → 敏感字段脱敏、非敏感原样。</p>
 *
 * <p>指标：对象级 {@code whale.abac.decision}，字段级 {@code whale.abac.field}（tag result 记判定分支）；
 * 未注册 Micrometer 时为空操作。</p>
 *
 * @author BlueWhale
 */
@Slf4j
public class AbacDecider {

    /** 对象级判定指标名 */
    static final String METRIC_NAME = "whale.abac.decision";

    /** 字段级判定指标名 */
    static final String FIELD_METRIC_NAME = "whale.abac.field";

    /** 字段级判定动作（字段读取） */
    public static final String FIELD_ACTION = "READ";

    /** 内置超级管理员角色编码 */
    public static final String SUPER_ADMIN = "super_admin";

    private final AbacSnapshotHolder snapshotHolder;
    private final MeterRegistry meterRegistry;

    /**
     * 构造数据策略判定器
     *
     * @param snapshotHolder 本地策略快照
     * @param meterRegistry 指标注册表（可空）
     */
    public AbacDecider(AbacSnapshotHolder snapshotHolder, MeterRegistry meterRegistry) {
        this.snapshotHolder = snapshotHolder;
        this.meterRegistry = meterRegistry;
    }

    /**
     * 对象级判权
     *
     * @param resourceKey 数据资源键（如 {@code data:crm:customer}）
     * @param action 动作（如 READ）
     * @param user 主体上下文
     * @return 判定结果
     */
    public Decision decide(String resourceKey, String action, AbacUserContext user) {
        if (user != null && user.hasRole(SUPER_ADMIN)) {
            record("super-admin");
            return new Decision(true, "super-admin", null);
        }
        List<AbacPolicyRule> rules = snapshotHolder.rules();
        if (!snapshotHolder.isLoaded()) {
            record("no-snapshot");
            return new Decision(false, "no-snapshot", null);
        }
        String matchedAllow = null;
        for (AbacPolicyRule rule : rules) {
            if (!rule.matches(resourceKey, action, user)) {
                continue;
            }
            if (rule.isDeny()) {
                record("deny");
                return new Decision(false, "deny", rule.policyCode());
            }
            if (matchedAllow == null) {
                matchedAllow = rule.policyCode();
            }
        }
        if (matchedAllow != null) {
            record("allow");
            return new Decision(true, "allow", matchedAllow);
        }
        record("default-deny");
        return new Decision(false, "default-deny", null);
    }

    /**
     * 字段级判权（ABAC-M2）：决定 {@code @DataField} 标注的字段是否按掩码脱敏。
     *
     * @param fieldResourceKey 字段资源键（如 {@code data:crm:customer:taxNo}）
     * @param sensitive 字段是否声明为敏感（{@code @DataField(sensitive = true)}）
     * @param user 主体上下文（可空：非 HTTP 上下文）
     * @return 字段判定结果（{@code masked=true} 表示序列化时应输出掩码）
     */
    public FieldDecision decideField(String fieldResourceKey, boolean sensitive, AbacUserContext user) {
        if (user == null) {
            recordField("no-context");
            return new FieldDecision(false, "no-context", null);
        }
        if (user.hasRole(SUPER_ADMIN)) {
            recordField("super-admin");
            return new FieldDecision(false, "super-admin", null);
        }
        List<AbacPolicyRule> rules = snapshotHolder.rules();
        if (!snapshotHolder.isLoaded()) {
            recordField("no-snapshot");
            return new FieldDecision(sensitive, "no-snapshot", null);
        }
        String matchedAllow = null;
        for (AbacPolicyRule rule : rules) {
            if (!rule.matches(fieldResourceKey, FIELD_ACTION, user)) {
                continue;
            }
            if (rule.isDeny()) {
                recordField("deny");
                return new FieldDecision(true, "deny", rule.policyCode());
            }
            if (matchedAllow == null) {
                matchedAllow = rule.policyCode();
            }
        }
        if (matchedAllow != null) {
            recordField("allow");
            return new FieldDecision(false, "allow", matchedAllow);
        }
        if (sensitive) {
            recordField("default-mask");
            return new FieldDecision(true, "default-mask", null);
        }
        recordField("default-keep");
        return new FieldDecision(false, "default-keep", null);
    }

    /**
     * 累加对象级判定结果指标（未注册 Micrometer 时为空操作）
     *
     * @param result 结果标签
     */
    private void record(String result) {
        if (meterRegistry != null) {
            meterRegistry.counter(METRIC_NAME, "result", result).increment();
        }
    }

    /**
     * 累加字段级判定结果指标（未注册 Micrometer 时为空操作）
     *
     * @param result 结果标签
     */
    private void recordField(String result) {
        if (meterRegistry != null) {
            meterRegistry.counter(FIELD_METRIC_NAME, "result", result).increment();
        }
    }

    /**
     * 对象级判权结果
     *
     * @param allowed 是否放行
     * @param reason 判定原因（super-admin / allow / deny / default-deny / no-snapshot）
     * @param policyCode 命中的策略编码（可空）
     * @author BlueWhale
     */
    public record Decision(boolean allowed, String reason, String policyCode) {
    }

    /**
     * 字段级判权结果
     *
     * @param masked 是否应脱敏（{@code true} 输出掩码）
     * @param reason 判定原因（super-admin / allow / deny / default-mask / default-keep / no-snapshot / no-context）
     * @param policyCode 命中的策略编码（可空）
     * @author BlueWhale
     */
    public record FieldDecision(boolean masked, String reason, String policyCode) {
    }
}

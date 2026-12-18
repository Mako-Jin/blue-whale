package com.bluewhale.common.security.abac;

import io.micrometer.core.instrument.MeterRegistry;
import lombok.extern.slf4j.Slf4j;

import java.util.List;

/**
 * 数据策略判定器（ABAC-M1）：按本地策略快照做对象级判权。
 *
 * <p>判定顺序：① 角色含 {@code super_admin} → 放行；② 快照从未加载成功 → 拒绝（no-snapshot，
 * fail-closed）；③ 命中任意 DENY 策略 → 拒绝（DENY 优先）；④ 命中任意 ALLOW 策略 → 放行；
 * ⑤ 无策略命中 → 拒绝（default-deny，对象级必须显式放行）。</p>
 *
 * <p>指标 {@code whale.abac.decision}（tag result = allow / deny / default-deny / no-snapshot /
 * super-admin），未注册 Micrometer 时为空操作。</p>
 *
 * @author BlueWhale
 */
@Slf4j
public class AbacDecider {

    /** 判定指标名 */
    static final String METRIC_NAME = "whale.abac.decision";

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
     * 累加判定结果指标（未注册 Micrometer 时为空操作）
     *
     * @param result 结果标签
     */
    private void record(String result) {
        if (meterRegistry != null) {
            meterRegistry.counter(METRIC_NAME, "result", result).increment();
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
}

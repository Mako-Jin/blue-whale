package com.bluewhale.common.security.abac;

import io.micrometer.core.instrument.MeterRegistry;
import lombok.extern.slf4j.Slf4j;

import java.util.ArrayList;
import java.util.List;

/**
 * 数据策略行过滤判定器（ABAC-M3）。
 *
 * <p>按本地策略快照对「资源键 + READ + 主体」计算行级过滤条件：</p>
 * <ol>
 *   <li>无 HTTP 主体上下文 → 不过滤（非 HTTP 调用不注入条件）；</li>
 *   <li>{@code super_admin} → 不过滤；</li>
 *   <li>快照未加载成功 → 拒绝（注入 {@code 1=0}，fail-closed）；</li>
 *   <li>命中任意 DENY 策略 → 拒绝；</li>
 *   <li>命中无条件 ALLOW 策略 → 不过滤（该主体可见全部行）；</li>
 *   <li>仅命中带 {@code conditionJson} 的 ALLOW 策略 → 条件按 OR 合并为行过滤谓词；
 *       条件全部不成立（缺占位符取值/非法条件）→ 拒绝（无可见行）；</li>
 *   <li>无任何匹配策略 → 不过滤（no-policy：对象级 PEP 负责默认拒绝，行级只做按策略收紧）。</li>
 * </ol>
 *
 * <p>指标 {@code whale.abac.row}（tag result = unrestricted / restricted / deny / no-snapshot /
 * super-admin / no-context），未注册 Micrometer 时为空操作。</p>
 *
 * @author BlueWhale
 */
@Slf4j
public class AbacRowFilter {

    /** 行级过滤判定指标名 */
    static final String METRIC_NAME = "whale.abac.row";

    private final AbacSnapshotHolder snapshotHolder;
    private final MeterRegistry meterRegistry;

    /**
     * 构造行过滤判定器
     *
     * @param snapshotHolder 本地策略快照
     * @param meterRegistry 指标注册表（可空）
     */
    public AbacRowFilter(AbacSnapshotHolder snapshotHolder, MeterRegistry meterRegistry) {
        this.snapshotHolder = snapshotHolder;
        this.meterRegistry = meterRegistry;
    }

    /**
     * 计算行过滤判定结果
     *
     * @param resourceKey 数据资源键（如 {@code data:crm:customer}）
     * @param action 动作（SELECT 查询固定为 READ）
     * @param user 主体上下文（可空）
     * @param qualifier 列限定前缀（表别名时 {@code t.}，否则空串）
     * @return 判定结果
     */
    public RowDecision decide(String resourceKey, String action, AbacUserContext user, String qualifier) {
        if (user == null) {
            record("no-context");
            return RowDecision.unrestricted("no-context");
        }
        if (user.hasRole(AbacDecider.SUPER_ADMIN)) {
            record("super-admin");
            return RowDecision.unrestricted("super-admin");
        }
        if (!snapshotHolder.isLoaded()) {
            record("no-snapshot");
            return RowDecision.denied("no-snapshot", null);
        }
        String columnPrefix = qualifier == null ? "" : qualifier;
        List<AbacPolicyRule> rules = snapshotHolder.rules();
        List<String> predicates = new ArrayList<>();
        String unconditionalAllow = null;
        boolean matchedAny = false;
        for (AbacPolicyRule rule : rules) {
            if (!rule.matches(resourceKey, action, user)) {
                continue;
            }
            matchedAny = true;
            if (rule.isDeny()) {
                record("deny");
                return RowDecision.denied("deny", rule.policyCode());
            }
            String condition = rule.conditionJson();
            if (condition == null || condition.isBlank()) {
                if (unconditionalAllow == null) {
                    unconditionalAllow = rule.policyCode();
                }
                continue;
            }
            AbacRowCondition.Result resolved = AbacRowCondition.resolve(condition, columnPrefix, user);
            if (resolved.satisfied()) {
                predicates.add("(" + resolved.predicate() + ")");
            } else {
                log.warn("[AbacRow] 策略条件不成立或非法，已忽略: policy={}, resource={}, userId={}",
                        rule.policyCode(), resourceKey, user.userId());
            }
        }
        if (unconditionalAllow != null) {
            record("unrestricted");
            return RowDecision.unrestricted("allow", unconditionalAllow);
        }
        if (!matchedAny) {
            record("no-policy");
            return RowDecision.unrestricted("no-policy");
        }
        if (predicates.isEmpty()) {
            record("deny");
            return RowDecision.denied("no-scope", null);
        }
        record("restricted");
        return new RowDecision(true, false, String.join(" OR ", predicates), "restricted", null);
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
     * 行过滤判定结果
     *
     * @param restricted 是否需要注入行过滤条件
     * @param denied 是否拒绝全部行（注入 {@code 1=0}）
     * @param predicate 行过滤谓词（{@code restricted=true} 时非空）
     * @param reason 判定原因（unrestricted / restricted / deny / no-snapshot / super-admin / no-context）
     * @param policyCode 命中的策略编码（可空）
     * @author BlueWhale
     */
    public record RowDecision(boolean restricted, boolean denied, String predicate, String reason,
                              String policyCode) {

        /**
         * 构造不过滤结果
         *
         * @param reason 原因
         * @return 不过滤结果
         */
        static RowDecision unrestricted(String reason) {
            return new RowDecision(false, false, null, reason, null);
        }

        /**
         * 构造不过滤结果（命中无条件 ALLOW 策略）
         *
         * @param reason 原因
         * @param policyCode 策略编码
         * @return 不过滤结果
         */
        static RowDecision unrestricted(String reason, String policyCode) {
            return new RowDecision(false, false, null, reason, policyCode);
        }

        /**
         * 构造拒绝全部行结果
         *
         * @param reason 原因
         * @param policyCode 策略编码（可空）
         * @return 拒绝结果
         */
        static RowDecision denied(String reason, String policyCode) {
            return new RowDecision(false, true, null, reason, policyCode);
        }
    }
}

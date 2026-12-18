package com.bluewhale.auth.domain.aggregate;

import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.domain.exception.DomainException;
import com.bluewhale.common.domain.model.Entity;

import java.time.LocalDateTime;
import java.util.Locale;
import java.util.Set;

/**
 * 数据策略聚合根（ABAC-M1，对应 {@code sys_abac_policy}）。
 *
 * <p>策略表达「某主体（用户 / 角色 / 部门 / 全员）对某数据资源模式（{@code data:crm:customer}、
 * {@code data:crm:*}）的某动作（READ / UPDATE / EXPORT / DELETE）允许或拒绝」；全局表不分租户
 * （与 {@code sys_permission} 一致）。判定时由服务侧策略快照执行：DENY 优先、默认拒绝。</p>
 *
 * <p><b>不变量</b>：① {@code policyCode} 非空且全局唯一（仓储预检 + DB 唯一约束兜底）；
 * ② {@code resourcePattern} 以 {@code data:} 开头（或为通配 {@code *}）；③ {@code action} 非空；
 * ④ {@code subjectType} ∈ {USER, ROLE, DEPT, ALL}；⑤ {@code subjectValue} 非空；
 * ⑥ {@code effect} ∈ {ALLOW, DENY}；⑦ {@code priority} ≥ 0；⑧ {@code status} ∈ {0, 1}。</p>
 *
 * <p>本类为纯领域对象，不依赖 Spring / MyBatis / Web 等框架类型。</p>
 *
 * @author BlueWhale
 */
public class AbacPolicyAggregate implements Entity<Long> {

    /** 主体类型：用户 */
    public static final String SUBJECT_USER = "USER";
    /** 主体类型：角色 */
    public static final String SUBJECT_ROLE = "ROLE";
    /** 主体类型：部门 */
    public static final String SUBJECT_DEPT = "DEPT";
    /** 主体类型：全员（已登录主体） */
    public static final String SUBJECT_ALL = "ALL";

    /** 效果：允许 */
    public static final String EFFECT_ALLOW = "ALLOW";
    /** 效果：拒绝（优先于允许） */
    public static final String EFFECT_DENY = "DENY";

    /** 状态：启用 */
    public static final int STATUS_ENABLED = 1;
    /** 状态：停用 */
    public static final int STATUS_DISABLED = 0;

    private static final Set<String> SUBJECT_TYPES = Set.of(SUBJECT_USER, SUBJECT_ROLE, SUBJECT_DEPT, SUBJECT_ALL);
    private static final Set<String> EFFECTS = Set.of(EFFECT_ALLOW, EFFECT_DENY);

    private final Long id;
    private final String policyCode;
    private String policyName;
    private String resourcePattern;
    private String action;
    private String subjectType;
    private String subjectValue;
    private String effect;
    private String conditionJson;
    private int priority;
    private int status;
    private String description;
    private final LocalDateTime createTime;
    private LocalDateTime updateTime;

    /**
     * 私有构造器：集中校验不变量
     *
     * @param id 主键（新建时为 {@code null}）
     * @param policyCode 策略编码
     * @param policyName 策略名称
     * @param resourcePattern 数据资源模式（如 {@code data:crm:customer}、{@code data:crm:*}）
     * @param action 动作（READ / UPDATE / EXPORT / DELETE 或 {@code *}）
     * @param subjectType 主体类型（USER / ROLE / DEPT / ALL）
     * @param subjectValue 主体值（用户 ID / 角色编码 / 部门 ID / {@code *}）
     * @param effect 效果（ALLOW / DENY）
     * @param conditionJson 附加条件 JSON（M2/M3 使用，可空）
     * @param priority 优先级（数字小者优先，保留给后续策略冲突仲裁）
     * @param status 状态（1 启用 / 0 停用）
     * @param description 描述（可空）
     * @param createTime 创建时间
     * @param updateTime 更新时间
     */
    private AbacPolicyAggregate(Long id, String policyCode, String policyName, String resourcePattern,
                                String action, String subjectType, String subjectValue, String effect,
                                String conditionJson, int priority, int status, String description,
                                LocalDateTime createTime, LocalDateTime updateTime) {
        this.id = id;
        this.policyCode = requireText(policyCode, "策略编码不能为空");
        this.policyName = requireText(policyName, "策略名称不能为空");
        this.resourcePattern = requirePattern(resourcePattern);
        this.action = requireAction(action);
        this.subjectType = requireSubjectType(subjectType);
        this.subjectValue = requireText(subjectValue, "主体值不能为空");
        this.effect = requireEffect(effect);
        this.conditionJson = normalizeNullable(conditionJson);
        this.priority = requirePriority(priority);
        this.status = requireStatus(status);
        this.description = normalizeNullable(description);
        this.createTime = createTime;
        this.updateTime = updateTime;
    }

    /**
     * 工厂方法：新建策略（默认启用）
     *
     * @param policyCode 策略编码
     * @param policyName 策略名称
     * @param resourcePattern 数据资源模式
     * @param action 动作
     * @param subjectType 主体类型
     * @param subjectValue 主体值
     * @param effect 效果（ALLOW / DENY）
     * @param conditionJson 附加条件 JSON（可空）
     * @param priority 优先级（可空，默认 100）
     * @param description 描述（可空）
     * @return 新建策略聚合
     */
    public static AbacPolicyAggregate create(String policyCode, String policyName, String resourcePattern,
                                             String action, String subjectType, String subjectValue,
                                             String effect, String conditionJson, Integer priority,
                                             String description) {
        LocalDateTime now = LocalDateTime.now();
        return new AbacPolicyAggregate(null, policyCode, policyName, resourcePattern, action, subjectType,
                subjectValue, effect, conditionJson, priority == null ? 100 : priority,
                STATUS_ENABLED, description, now, now);
    }

    /**
     * 重建方法：由持久化数据还原策略聚合
     *
     * @param id 主键
     * @param policyCode 策略编码
     * @param policyName 策略名称
     * @param resourcePattern 数据资源模式
     * @param action 动作
     * @param subjectType 主体类型
     * @param subjectValue 主体值
     * @param effect 效果
     * @param conditionJson 附加条件 JSON（可空）
     * @param priority 优先级
     * @param status 状态
     * @param description 描述（可空）
     * @param createTime 创建时间
     * @param updateTime 更新时间
     * @return 还原的策略聚合
     */
    public static AbacPolicyAggregate reconstitute(Long id, String policyCode, String policyName,
                                                   String resourcePattern, String action, String subjectType,
                                                   String subjectValue, String effect, String conditionJson,
                                                   Integer priority, Integer status, String description,
                                                   LocalDateTime createTime, LocalDateTime updateTime) {
        return new AbacPolicyAggregate(id, policyCode, policyName, resourcePattern, action, subjectType,
                subjectValue, effect, conditionJson, priority == null ? 100 : priority,
                status == null ? STATUS_ENABLED : status, description, createTime, updateTime);
    }

    /**
     * 行为：更新策略规则（名称 / 资源模式 / 动作 / 主体 / 效果 / 条件 / 优先级 / 描述，整体替换）
     *
     * @param policyName 策略名称
     * @param resourcePattern 数据资源模式
     * @param action 动作
     * @param subjectType 主体类型
     * @param subjectValue 主体值
     * @param effect 效果
     * @param conditionJson 附加条件 JSON（可空）
     * @param priority 优先级（可空保持原值）
     * @param description 描述（可空）
     */
    public void updateRule(String policyName, String resourcePattern, String action, String subjectType,
                           String subjectValue, String effect, String conditionJson, Integer priority,
                           String description) {
        this.policyName = requireText(policyName, "策略名称不能为空");
        this.resourcePattern = requirePattern(resourcePattern);
        this.action = requireAction(action);
        this.subjectType = requireSubjectType(subjectType);
        this.subjectValue = requireText(subjectValue, "主体值不能为空");
        this.effect = requireEffect(effect);
        this.conditionJson = normalizeNullable(conditionJson);
        if (priority != null) {
            this.priority = requirePriority(priority);
        }
        this.description = normalizeNullable(description);
        this.updateTime = LocalDateTime.now();
    }

    /**
     * 行为：变更启停状态
     *
     * @param targetStatus 目标状态（1 启用 / 0 停用）
     */
    public void changeStatus(int targetStatus) {
        this.status = requireStatus(targetStatus);
        this.updateTime = LocalDateTime.now();
    }

    /**
     * 判断策略是否启用
     *
     * @return 启用返回 {@code true}
     */
    public boolean isEnabled() {
        return status == STATUS_ENABLED;
    }

    /**
     * 判断是否拒绝型策略
     *
     * @return DENY 返回 {@code true}
     */
    public boolean isDeny() {
        return EFFECT_DENY.equals(effect);
    }

    /**
     * 校验非空文本并去除首尾空白
     *
     * @param value 原始文本
     * @param message 为空时的错误信息
     * @return 去空白后的文本
     */
    private static String requireText(String value, String message) {
        if (value == null || value.isBlank()) {
            throw new DomainException(ErrorCode.PARAM_ERROR, message);
        }
        return value.trim();
    }

    /**
     * 校验资源模式：{@code *} 或 {@code data:} 开头的资源键模式
     *
     * @param value 原始资源模式
     * @return 去空白后的资源模式
     */
    private static String requirePattern(String value) {
        String text = requireText(value, "数据资源模式不能为空");
        if (!"*".equals(text) && !text.startsWith("data:")) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "数据资源模式必须以 data: 开头（如 data:crm:customer）");
        }
        return text;
    }

    /**
     * 校验动作：非空且统一大写
     *
     * @param value 原始动作
     * @return 大写动作
     */
    private static String requireAction(String value) {
        return requireText(value, "动作不能为空").toUpperCase(Locale.ROOT);
    }

    /**
     * 校验并归一化主体类型
     *
     * @param value 原始主体类型
     * @return 大写主体类型
     */
    private static String requireSubjectType(String value) {
        String normalized = requireText(value, "主体类型不能为空").toUpperCase(Locale.ROOT);
        if (!SUBJECT_TYPES.contains(normalized)) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "主体类型非法，仅支持 USER / ROLE / DEPT / ALL");
        }
        return normalized;
    }

    /**
     * 校验并归一化效果
     *
     * @param value 原始效果
     * @return 大写效果
     */
    private static String requireEffect(String value) {
        String normalized = requireText(value, "策略效果不能为空").toUpperCase(Locale.ROOT);
        if (!EFFECTS.contains(normalized)) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "策略效果非法，仅支持 ALLOW / DENY");
        }
        return normalized;
    }

    /**
     * 校验优先级非负
     *
     * @param value 优先级
     * @return 优先级
     */
    private static int requirePriority(int value) {
        if (value < 0) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "优先级不能为负数");
        }
        return value;
    }

    /**
     * 校验状态取值
     *
     * @param value 状态值
     * @return 状态值
     */
    private static int requireStatus(int value) {
        if (value != STATUS_ENABLED && value != STATUS_DISABLED) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "状态值非法，仅支持 1（启用）/ 0（停用）");
        }
        return value;
    }

    /**
     * 可空文本归一化（空白视为空）
     *
     * @param value 原始文本
     * @return 去空白后的文本或 {@code null}
     */
    private static String normalizeNullable(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    /**
     * 获取主键
     *
     * @return 主键
     */
    @Override
    public Long getId() {
        return id;
    }

    /**
     * 获取策略编码
     *
     * @return 策略编码
     */
    public String getPolicyCode() {
        return policyCode;
    }

    /**
     * 获取策略名称
     *
     * @return 策略名称
     */
    public String getPolicyName() {
        return policyName;
    }

    /**
     * 获取数据资源模式
     *
     * @return 资源模式
     */
    public String getResourcePattern() {
        return resourcePattern;
    }

    /**
     * 获取动作
     *
     * @return 动作
     */
    public String getAction() {
        return action;
    }

    /**
     * 获取主体类型
     *
     * @return 主体类型
     */
    public String getSubjectType() {
        return subjectType;
    }

    /**
     * 获取主体值
     *
     * @return 主体值
     */
    public String getSubjectValue() {
        return subjectValue;
    }

    /**
     * 获取效果
     *
     * @return ALLOW / DENY
     */
    public String getEffect() {
        return effect;
    }

    /**
     * 获取附加条件 JSON
     *
     * @return 条件 JSON（可空）
     */
    public String getConditionJson() {
        return conditionJson;
    }

    /**
     * 获取优先级
     *
     * @return 优先级
     */
    public int getPriority() {
        return priority;
    }

    /**
     * 获取状态
     *
     * @return 状态（1 启用 / 0 停用）
     */
    public int getStatus() {
        return status;
    }

    /**
     * 获取描述
     *
     * @return 描述（可空）
     */
    public String getDescription() {
        return description;
    }

    /**
     * 获取创建时间
     *
     * @return 创建时间
     */
    public LocalDateTime getCreateTime() {
        return createTime;
    }

    /**
     * 获取更新时间
     *
     * @return 更新时间
     */
    public LocalDateTime getUpdateTime() {
        return updateTime;
    }
}

package com.bluewhale.auth.application.service.impl;

import com.bluewhale.auth.application.event.DomainEventPublisher;
import com.bluewhale.auth.application.model.command.SaveAbacPolicyCommand;
import com.bluewhale.auth.application.model.query.AbacPolicyPageQuery;
import com.bluewhale.auth.application.model.vo.AbacPolicySnapshotVO;
import com.bluewhale.auth.application.model.vo.AbacPolicyVO;
import com.bluewhale.auth.application.service.AbacPolicyAppService;
import com.bluewhale.auth.domain.aggregate.AbacPolicyAggregate;
import com.bluewhale.auth.domain.aggregate.ResourceAggregate;
import com.bluewhale.auth.domain.event.AbacPolicyDomainEvent;
import com.bluewhale.auth.domain.event.AuthDomainEvent;
import com.bluewhale.auth.domain.repository.AbacPolicyRepository;
import com.bluewhale.auth.domain.repository.ResourceRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.core.result.PageResult;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;

/**
 * 数据策略应用服务实现（ABAC-M1）。
 *
 * <p>策略编码全局唯一（仓储预检 + DB 唯一约束兜底）；变更后发布 {@link AbacPolicyDomainEvent}，
 * 由基础设施层广播触发业务服务刷新本地策略快照。快照按服务裁剪：仅下发模式命中本服务
 * 已登记数据资源（{@code DATA_OBJECT}/{@code FIELD}）的启用策略。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class AbacPolicyAppServiceImpl implements AbacPolicyAppService {

    private final AbacPolicyRepository policyRepository;
    private final ResourceRepository resourceRepository;
    private final DomainEventPublisher domainEventPublisher;

    /**
     * 新建策略
     *
     * @param command 保存命令
     * @return 视图对象
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public AbacPolicyVO create(SaveAbacPolicyCommand command) {
        if (!StringUtils.hasText(command.policyCode())) {
            throw new BizException(ErrorCode.PARAM_ERROR, "auth.abac.policy-code-required", "策略编码不能为空");
        }
        if (policyRepository.existsByCode(command.policyCode().trim(), null)) {
            throw new BizException(ErrorCode.PARAM_ERROR, "auth.abac.policy-code-exists", "策略编码已存在");
        }
        AbacPolicyAggregate policy = AbacPolicyAggregate.create(command.policyCode(), command.policyName(),
                command.resourcePattern(), command.action(), command.subjectType(), command.subjectValue(),
                command.effect(), command.conditionJson(), command.priority(), command.description());
        applyStatus(policy, command.status());
        AbacPolicyAggregate saved = policyRepository.save(policy);
        publish(saved, AuthDomainEvent.ChangeType.CREATED);
        return AbacPolicyVO.from(saved);
    }

    /**
     * 更新策略（策略编码不可变）
     *
     * @param id 主键
     * @param command 保存命令
     * @return 视图对象
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public AbacPolicyVO update(Long id, SaveAbacPolicyCommand command) {
        AbacPolicyAggregate policy = require(id);
        policy.updateRule(command.policyName(), command.resourcePattern(), command.action(),
                command.subjectType(), command.subjectValue(), command.effect(), command.conditionJson(),
                command.priority(), command.description());
        applyStatus(policy, command.status());
        AbacPolicyAggregate saved = policyRepository.save(policy);
        publish(saved, AuthDomainEvent.ChangeType.UPDATED);
        return AbacPolicyVO.from(saved);
    }

    /**
     * 删除策略（逻辑删除）
     *
     * @param id 主键
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public void delete(Long id) {
        AbacPolicyAggregate policy = require(id);
        policyRepository.deleteById(id);
        publish(policy, AuthDomainEvent.ChangeType.DELETED);
    }

    /**
     * 查询策略详情
     *
     * @param id 主键
     * @return 视图对象
     */
    @Override
    public AbacPolicyVO get(Long id) {
        return AbacPolicyVO.from(require(id));
    }

    /**
     * 分页查询策略
     *
     * @param query 分页查询
     * @return 分页结果
     */
    @Override
    public PageResult<AbacPolicyVO> page(AbacPolicyPageQuery query) {
        long current = Math.max(query.current(), 1L);
        long size = Math.max(query.size(), 1L);
        AbacPolicyRepository.PolicyPage page = policyRepository.page(current, size, query.keyword(),
                query.subjectType(), query.effect(), query.status());
        List<AbacPolicyVO> records = page.records().stream().map(AbacPolicyVO::from).toList();
        return PageResult.of(records, page.total(), current, size);
    }

    /**
     * 查询某服务生效的数据策略快照
     *
     * @param serviceName 服务名（spring.application.name）
     * @return 策略快照列表（按优先级升序）
     */
    @Override
    public List<AbacPolicySnapshotVO> snapshot(String serviceName) {
        if (!StringUtils.hasText(serviceName)) {
            return List.of();
        }
        List<String> dataKeys = resourceRepository.findEnabledByService(serviceName.trim()).stream()
                .filter(resource -> ResourceAggregate.TYPE_DATA_OBJECT.equals(resource.getResourceType())
                        || ResourceAggregate.TYPE_FIELD.equals(resource.getResourceType()))
                .map(ResourceAggregate::getResourceKey)
                .toList();
        if (dataKeys.isEmpty()) {
            return List.of();
        }
        return policyRepository.listEnabled().stream()
                .filter(policy -> dataKeys.stream().anyMatch(key -> patternMatches(policy.getResourcePattern(), key)))
                .map(policy -> new AbacPolicySnapshotVO(policy.getPolicyCode(), policy.getResourcePattern(),
                        policy.getAction(), policy.getSubjectType(), policy.getSubjectValue(),
                        policy.getEffect(), policy.getConditionJson(), policy.getPriority()))
                .toList();
    }

    /**
     * 按主键加载策略，不存在时抛业务异常
     *
     * @param id 主键
     * @return 策略聚合
     */
    private AbacPolicyAggregate require(Long id) {
        return policyRepository.findById(id)
                .orElseThrow(() -> new BizException(ErrorCode.NOT_FOUND,
                        "auth.abac.policy-not-found", "数据策略不存在"));
    }

    /**
     * 按入参状态同步聚合根状态（仅处理停用；启用为默认）
     *
     * @param policy 策略聚合
     * @param status 目标状态（可空）
     */
    private void applyStatus(AbacPolicyAggregate policy, Integer status) {
        if (status != null && status == AbacPolicyAggregate.STATUS_DISABLED) {
            policy.changeStatus(AbacPolicyAggregate.STATUS_DISABLED);
        }
    }

    /**
     * 资源模式匹配：{@code *} 匹配全部；以 {@code *} 结尾按前缀匹配；否则精确匹配
     *
     * @param pattern 资源模式
     * @param resourceKey 资源键
     * @return 命中返回 {@code true}
     */
    private static boolean patternMatches(String pattern, String resourceKey) {
        if (!StringUtils.hasText(pattern) || !StringUtils.hasText(resourceKey)) {
            return false;
        }
        if ("*".equals(pattern)) {
            return true;
        }
        if (pattern.endsWith("*")) {
            return resourceKey.startsWith(pattern.substring(0, pattern.length() - 1));
        }
        return pattern.equals(resourceKey);
    }

    /**
     * 发布数据策略领域事件
     *
     * @param policy 策略聚合
     * @param type 变更类型
     */
    private void publish(AbacPolicyAggregate policy, AuthDomainEvent.ChangeType type) {
        domainEventPublisher.publish(new AbacPolicyDomainEvent(policy.getId(), type, System.currentTimeMillis()));
    }
}

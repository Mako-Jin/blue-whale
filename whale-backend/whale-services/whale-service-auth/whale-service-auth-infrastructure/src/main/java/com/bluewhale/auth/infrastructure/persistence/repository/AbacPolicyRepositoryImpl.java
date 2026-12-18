package com.bluewhale.auth.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.auth.domain.aggregate.AbacPolicyAggregate;
import com.bluewhale.auth.domain.repository.AbacPolicyRepository;
import com.bluewhale.auth.infrastructure.persistence.assembler.AbacPolicyPersistenceAssembler;
import com.bluewhale.auth.infrastructure.persistence.mapper.SysAbacPolicyMapper;
import com.bluewhale.auth.infrastructure.persistence.po.SysAbacPolicyPo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 数据策略仓储 MyBatis-Plus 实现（ABAC-M1）。
 *
 * <p>全局表不参与租户过滤；逻辑删除由 {@code deleted} 列承担（MyBatis-Plus 全局配置）。</p>
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class AbacPolicyRepositoryImpl implements AbacPolicyRepository {

    private final SysAbacPolicyMapper policyMapper;

    /**
     * 分页查询数据策略（keyword 模糊匹配编码/名称/主体值，按 priority 升序）
     *
     * @param current 当前页码
     * @param size 每页条数
     * @param keyword 关键字（可空）
     * @param subjectType 主体类型过滤（可空）
     * @param effect 效果过滤（可空）
     * @param status 状态过滤（可空）
     * @return 策略分页结果
     */
    @Override
    public PolicyPage page(long current, long size, String keyword, String subjectType, String effect,
                           Integer status) {
        LambdaQueryWrapper<SysAbacPolicyPo> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(keyword)) {
            String escaped = escapeLike(keyword);
            wrapper.and(w -> w.like(SysAbacPolicyPo::getPolicyCode, escaped)
                    .or().like(SysAbacPolicyPo::getPolicyName, escaped)
                    .or().like(SysAbacPolicyPo::getSubjectValue, escaped));
        }
        if (StringUtils.hasText(subjectType)) {
            wrapper.eq(SysAbacPolicyPo::getSubjectType, subjectType.trim().toUpperCase(java.util.Locale.ROOT));
        }
        if (StringUtils.hasText(effect)) {
            wrapper.eq(SysAbacPolicyPo::getEffect, effect.trim().toUpperCase(java.util.Locale.ROOT));
        }
        if (status != null) {
            wrapper.eq(SysAbacPolicyPo::getStatus, status);
        }
        wrapper.orderByAsc(SysAbacPolicyPo::getPriority).orderByAsc(SysAbacPolicyPo::getId);
        Page<SysAbacPolicyPo> page = policyMapper.selectPage(Page.of(current, size), wrapper);
        List<AbacPolicyAggregate> records = page.getRecords().stream()
                .map(AbacPolicyPersistenceAssembler::toDomain).toList();
        return new PolicyPage(records, page.getTotal());
    }

    /**
     * 按主键查询策略
     *
     * @param id 主键
     * @return 策略聚合；不存在时返回空
     */
    @Override
    public Optional<AbacPolicyAggregate> findById(Long id) {
        SysAbacPolicyPo po = policyMapper.selectOne(new LambdaQueryWrapper<SysAbacPolicyPo>()
                .eq(SysAbacPolicyPo::getId, id));
        return Optional.ofNullable(po).map(AbacPolicyPersistenceAssembler::toDomain);
    }

    /**
     * 判断策略编码是否已存在（排除指定策略自身）
     *
     * @param policyCode 策略编码
     * @param excludeId 排除的策略 ID（新建传 {@code null}）
     * @return 已存在返回 {@code true}
     */
    @Override
    public boolean existsByCode(String policyCode, Long excludeId) {
        LambdaQueryWrapper<SysAbacPolicyPo> wrapper = new LambdaQueryWrapper<SysAbacPolicyPo>()
                .eq(SysAbacPolicyPo::getPolicyCode, policyCode);
        if (excludeId != null) {
            wrapper.ne(SysAbacPolicyPo::getId, excludeId);
        }
        Long count = policyMapper.selectCount(wrapper);
        return count != null && count > 0;
    }

    /**
     * 保存策略：无主键新增（回填 ID），有主键按 ID 更新
     *
     * @param policy 策略聚合
     * @return 回填主键后的聚合
     */
    @Override
    public AbacPolicyAggregate save(AbacPolicyAggregate policy) {
        SysAbacPolicyPo po = AbacPolicyPersistenceAssembler.toPo(policy);
        if (po.getId() == null) {
            policyMapper.insert(po);
        } else {
            policyMapper.updateById(po);
        }
        return AbacPolicyPersistenceAssembler.toDomain(po);
    }

    /**
     * 删除策略（逻辑删除）
     *
     * @param id 主键
     */
    @Override
    public void deleteById(Long id) {
        policyMapper.delete(new LambdaQueryWrapper<SysAbacPolicyPo>().eq(SysAbacPolicyPo::getId, id));
    }

    /**
     * 查询全部启用策略（按优先级升序）
     *
     * @return 启用策略列表
     */
    @Override
    public List<AbacPolicyAggregate> listEnabled() {
        return policyMapper.selectList(new LambdaQueryWrapper<SysAbacPolicyPo>()
                        .eq(SysAbacPolicyPo::getStatus, AbacPolicyAggregate.STATUS_ENABLED)
                        .orderByAsc(SysAbacPolicyPo::getPriority).orderByAsc(SysAbacPolicyPo::getId))
                .stream().map(AbacPolicyPersistenceAssembler::toDomain).toList();
    }

    /**
     * LIKE 关键字转义：反斜杠、百分号、下划线（MySQL LIKE 默认以反斜杠为转义符）
     *
     * @param keyword 原始关键字
     * @return 转义后的关键字
     */
    private static String escapeLike(String keyword) {
        return keyword.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}

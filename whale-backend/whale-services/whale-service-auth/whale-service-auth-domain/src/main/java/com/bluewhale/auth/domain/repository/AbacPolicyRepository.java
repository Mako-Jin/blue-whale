package com.bluewhale.auth.domain.repository;

import com.bluewhale.auth.domain.aggregate.AbacPolicyAggregate;

import java.util.List;
import java.util.Optional;

/**
 * 数据策略仓储端口（ABAC-M1）：契约定义于领域层，由 {@code infrastructure} 适配实现。
 *
 * <p>{@code sys_abac_policy} 为平台级全局表（与 {@code sys_permission} 一致），不参与租户行级过滤。</p>
 *
 * @author BlueWhale
 */
public interface AbacPolicyRepository {

    /**
     * 分页查询数据策略（按资源模式 / 主体类型 / 效果 / 状态过滤，关键字模糊匹配编码/名称/主体值）
     *
     * @param current 当前页码
     * @param size 每页条数
     * @param keyword 关键字（可空）
     * @param subjectType 主体类型精确过滤（可空）
     * @param effect 效果精确过滤（可空）
     * @param status 状态精确过滤（可空）
     * @return 策略分页结果
     */
    PolicyPage page(long current, long size, String keyword, String subjectType, String effect, Integer status);

    /**
     * 按主键查询策略
     *
     * @param id 主键
     * @return 策略聚合；不存在时返回空
     */
    Optional<AbacPolicyAggregate> findById(Long id);

    /**
     * 判断策略编码是否已存在（排除指定策略自身）
     *
     * @param policyCode 策略编码
     * @param excludeId 排除的策略 ID（新建传 {@code null}）
     * @return 已存在返回 {@code true}
     */
    boolean existsByCode(String policyCode, Long excludeId);

    /**
     * 保存策略（主键为空新增，否则按主键更新）
     *
     * @param policy 策略聚合
     * @return 回填主键后的聚合
     */
    AbacPolicyAggregate save(AbacPolicyAggregate policy);

    /**
     * 删除策略（逻辑删除）
     *
     * @param id 主键
     */
    void deleteById(Long id);

    /**
     * 查询全部启用策略（按优先级升序，供内网快照下发）
     *
     * @return 启用策略列表
     */
    List<AbacPolicyAggregate> listEnabled();

    /**
     * 策略分页结果
     *
     * @param records 当前页策略
     * @param total 总条数
     */
    record PolicyPage(List<AbacPolicyAggregate> records, long total) {
    }
}

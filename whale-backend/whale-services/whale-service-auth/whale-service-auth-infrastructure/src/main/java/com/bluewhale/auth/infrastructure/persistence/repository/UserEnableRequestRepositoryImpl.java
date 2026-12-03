package com.bluewhale.auth.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.auth.domain.aggregate.UserEnableRequest;
import com.bluewhale.auth.domain.repository.UserEnableRequestRepository;
import com.bluewhale.auth.infrastructure.persistence.mapper.SysUserEnableRequestMapper;
import com.bluewhale.auth.infrastructure.persistence.po.SysUserEnableRequestPo;
import com.bluewhale.common.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * 用户启用申请仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class UserEnableRequestRepositoryImpl implements UserEnableRequestRepository {

    /** 逻辑删除：未删除 */
    private static final int DELETED_NO = 0;

    private final SysUserEnableRequestMapper mapper;

    @Override
    public UserEnableRequest save(UserEnableRequest request) {
        SysUserEnableRequestPo po = toPo(request);
        if (po.getId() == null) {
            po.setTenantId(TenantContext.requireId());
            po.setDeleted(DELETED_NO);
            mapper.insert(po);
        } else if (mapper.updateById(po) == 0) {
            throw new IllegalStateException("更新启用申请失败，记录不存在或已被删除: id=" + po.getId());
        }
        return toDomain(po);
    }

    @Override
    public Optional<UserEnableRequest> findById(Long id) {
        SysUserEnableRequestPo po = mapper.selectOne(new LambdaQueryWrapper<SysUserEnableRequestPo>()
                .eq(SysUserEnableRequestPo::getId, id)
                .eq(SysUserEnableRequestPo::getTenantId, TenantContext.requireId())
                .eq(SysUserEnableRequestPo::getDeleted, DELETED_NO));
        return Optional.ofNullable(po).map(this::toDomain);
    }

    @Override
    public Optional<UserEnableRequest> findPendingByUserId(Long userId) {
        SysUserEnableRequestPo po = mapper.selectOne(new LambdaQueryWrapper<SysUserEnableRequestPo>()
                .eq(SysUserEnableRequestPo::getTenantId, TenantContext.requireId())
                .eq(SysUserEnableRequestPo::getUserId, userId)
                .eq(SysUserEnableRequestPo::getStatus, UserEnableRequest.STATUS_PENDING)
                .eq(SysUserEnableRequestPo::getDeleted, DELETED_NO)
                .orderByDesc(SysUserEnableRequestPo::getRequestedAt)
                .last("LIMIT 1"));
        return Optional.ofNullable(po).map(this::toDomain);
    }

    @Override
    public UserEnableRequestPage page(long current, long size, String status) {
        LambdaQueryWrapper<SysUserEnableRequestPo> wrapper = new LambdaQueryWrapper<SysUserEnableRequestPo>()
                .eq(SysUserEnableRequestPo::getTenantId, TenantContext.requireId())
                .eq(SysUserEnableRequestPo::getDeleted, DELETED_NO)
                .eq(StringUtils.hasText(status), SysUserEnableRequestPo::getStatus, status)
                .orderByDesc(SysUserEnableRequestPo::getRequestedAt);
        Page<SysUserEnableRequestPo> result = mapper.selectPage(new Page<>(current, size), wrapper);
        List<UserEnableRequest> records = result.getRecords().stream().map(this::toDomain).toList();
        return new UserEnableRequestPage(records, result.getTotal());
    }

    /**
     * 领域聚合转持久化对象
     *
     * @param request 申请聚合
     * @return 持久化对象
     */
    private SysUserEnableRequestPo toPo(UserEnableRequest request) {
        SysUserEnableRequestPo po = new SysUserEnableRequestPo();
        po.setId(request.getId());
        po.setTenantId(request.getTenantId());
        po.setUserId(request.getUserId());
        po.setStatus(request.getStatus());
        po.setReason(request.getReason());
        po.setRequestedBy(request.getRequestedBy());
        po.setRequestedAt(request.getRequestedAt());
        po.setDecidedBy(request.getDecidedBy());
        po.setDecidedAt(request.getDecidedAt());
        po.setDecisionRemark(request.getDecisionRemark());
        po.setCreateTime(request.getCreateTime());
        po.setUpdateTime(LocalDateTime.now());
        return po;
    }

    /**
     * 持久化对象转领域聚合
     *
     * @param po 持久化对象
     * @return 申请聚合
     */
    private UserEnableRequest toDomain(SysUserEnableRequestPo po) {
        return UserEnableRequest.restore(po.getId(), po.getTenantId(), po.getUserId(), po.getStatus(),
                po.getReason(), po.getRequestedBy(), po.getRequestedAt(), po.getDecidedBy(),
                po.getDecidedAt(), po.getDecisionRemark(), po.getCreateTime(), po.getUpdateTime());
    }
}

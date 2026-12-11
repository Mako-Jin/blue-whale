package com.bluewhale.bi.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.bi.domain.model.BiShare;
import com.bluewhale.bi.domain.repository.BiShareRepository;
import com.bluewhale.bi.infrastructure.persistence.mapper.BiShareMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiSharePo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 分享配置仓储实现。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class BiShareRepositoryImpl implements BiShareRepository {

    private final BiShareMapper shareMapper;

    @Override
    public List<BiShare> page(String keyword, Integer status, int current, int size) {
        Page<BiSharePo> page = shareMapper.selectPage(new Page<>(current, size), wrapper(keyword, status));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(String keyword, Integer status) {
        Long total = shareMapper.selectCount(wrapper(keyword, status));
        return total == null ? 0L : total;
    }

    @Override
    public Optional<BiShare> findById(Long id) {
        return Optional.ofNullable(shareMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<BiShare> findByCode(String shareCode) {
        if (!StringUtils.hasText(shareCode)) {
            return Optional.empty();
        }
        List<BiSharePo> records = shareMapper.selectList(new LambdaQueryWrapper<BiSharePo>()
                .eq(BiSharePo::getShareCode, shareCode.trim())
                .last("LIMIT 1"));
        return records.isEmpty() ? Optional.empty() : Optional.of(toDomain(records.get(0)));
    }

    @Override
    public List<BiShare> listByDashboardId(Long dashboardId) {
        return shareMapper.selectList(new LambdaQueryWrapper<BiSharePo>()
                        .eq(BiSharePo::getDashboardId, dashboardId)
                        .orderByDesc(BiSharePo::getId))
                .stream().map(this::toDomain).toList();
    }

    @Override
    public void insert(BiShare share) {
        BiSharePo po = new BiSharePo();
        fill(po, share);
        po.setVersion(1L);
        shareMapper.insert(po);
        share.setId(po.getId());
        share.setVersion(po.getVersion());
        share.setCreateTime(po.getCreateTime());
        share.setUpdateTime(po.getUpdateTime());
    }

    @Override
    public boolean update(BiShare share) {
        BiSharePo po = new BiSharePo();
        po.setId(share.getId());
        po.setVersion(share.getVersion());
        fill(po, share);
        int rows = shareMapper.updateById(po);
        if (rows == 0) {
            return false;
        }
        share.setVersion(share.getVersion() + 1);
        return true;
    }

    @Override
    public void deleteById(Long id) {
        shareMapper.deleteById(id);
    }

    /**
     * 构造列表查询条件。
     *
     * @param keyword 关键字（分享编码/说明）
     * @param status 状态过滤
     * @return 查询条件
     */
    private LambdaQueryWrapper<BiSharePo> wrapper(String keyword, Integer status) {
        LambdaQueryWrapper<BiSharePo> wrapper = new LambdaQueryWrapper<>();
        if (status != null) {
            wrapper.eq(BiSharePo::getStatus, status);
        }
        if (StringUtils.hasText(keyword)) {
            String like = keyword.trim();
            wrapper.and(inner -> inner.like(BiSharePo::getShareCode, like)
                    .or().like(BiSharePo::getDescription, like));
        }
        wrapper.orderByDesc(BiSharePo::getId);
        return wrapper;
    }

    /**
     * 实体转领域对象。
     *
     * @param po 实体
     * @return 分享配置
     */
    private BiShare toDomain(BiSharePo po) {
        BiShare share = new BiShare();
        share.setId(po.getId());
        share.setTenantId(po.getTenantId());
        share.setDashboardId(po.getDashboardId());
        share.setShareCode(po.getShareCode());
        share.setScopeJson(po.getScopeJson());
        share.setAnonymous(po.getAnonymous() == null ? 0 : po.getAnonymous());
        share.setDomainWhitelist(po.getDomainWhitelist());
        share.setExpireAt(po.getExpireAt());
        share.setStatus(po.getStatus() == null ? 1 : po.getStatus());
        share.setDescription(po.getDescription());
        share.setVersion(po.getVersion() == null ? 1L : po.getVersion());
        share.setCreateTime(po.getCreateTime());
        share.setUpdateTime(po.getUpdateTime());
        return share;
    }

    /**
     * 领域对象写入实体。
     *
     * @param po 实体
     * @param share 分享配置
     */
    private void fill(BiSharePo po, BiShare share) {
        po.setDashboardId(share.getDashboardId());
        po.setShareCode(share.getShareCode());
        po.setScopeJson(share.getScopeJson());
        po.setAnonymous(share.getAnonymous());
        po.setDomainWhitelist(share.getDomainWhitelist());
        po.setExpireAt(share.getExpireAt());
        po.setStatus(share.getStatus());
        po.setDescription(share.getDescription());
    }
}

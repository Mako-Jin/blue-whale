package com.bluewhale.bi.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.bi.domain.model.BiDashboardVersion;
import com.bluewhale.bi.domain.repository.BiDashboardVersionRepository;
import com.bluewhale.bi.infrastructure.persistence.mapper.BiDashboardVersionMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiDashboardVersionPo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * 大屏发布版本仓储实现（版本只增不改）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class BiDashboardVersionRepositoryImpl implements BiDashboardVersionRepository {

    private final BiDashboardVersionMapper versionMapper;

    @Override
    public List<BiDashboardVersion> listByDashboardId(Long dashboardId) {
        return versionMapper.selectList(new LambdaQueryWrapper<BiDashboardVersionPo>()
                        .eq(BiDashboardVersionPo::getDashboardId, dashboardId)
                        .orderByDesc(BiDashboardVersionPo::getVersionNo))
                .stream().map(this::toDomain).toList();
    }

    @Override
    public Optional<BiDashboardVersion> findByDashboardIdAndVersionNo(Long dashboardId, int versionNo) {
        return Optional.ofNullable(versionMapper.selectOne(new LambdaQueryWrapper<BiDashboardVersionPo>()
                        .eq(BiDashboardVersionPo::getDashboardId, dashboardId)
                        .eq(BiDashboardVersionPo::getVersionNo, versionNo)))
                .map(this::toDomain);
    }

    @Override
    public Optional<BiDashboardVersion> findLatest(Long dashboardId) {
        List<BiDashboardVersionPo> records = versionMapper.selectList(
                new LambdaQueryWrapper<BiDashboardVersionPo>()
                        .eq(BiDashboardVersionPo::getDashboardId, dashboardId)
                        .orderByDesc(BiDashboardVersionPo::getVersionNo)
                        .last("LIMIT 1"));
        return records.isEmpty() ? Optional.empty() : Optional.of(toDomain(records.get(0)));
    }

    @Override
    public void insert(BiDashboardVersion version) {
        BiDashboardVersionPo po = new BiDashboardVersionPo();
        po.setDashboardId(version.getDashboardId());
        po.setVersionNo(version.getVersionNo());
        po.setSnapshotJson(version.getSnapshotJson());
        po.setPublishedBy(version.getPublishedBy());
        po.setPublishedAt(version.getPublishedAt());
        po.setRemark(version.getRemark());
        versionMapper.insert(po);
        version.setId(po.getId());
        version.setCreateTime(po.getCreateTime());
    }

    /**
     * 实体转领域对象。
     *
     * @param po 实体
     * @return 版本
     */
    private BiDashboardVersion toDomain(BiDashboardVersionPo po) {
        BiDashboardVersion version = new BiDashboardVersion();
        version.setId(po.getId());
        version.setDashboardId(po.getDashboardId());
        version.setVersionNo(po.getVersionNo() == null ? 0 : po.getVersionNo());
        version.setSnapshotJson(po.getSnapshotJson());
        version.setPublishedBy(po.getPublishedBy());
        version.setPublishedAt(po.getPublishedAt());
        version.setRemark(po.getRemark());
        version.setCreateTime(po.getCreateTime());
        return version;
    }
}

package com.bluewhale.bi.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.bi.domain.model.BiDashboard;
import com.bluewhale.bi.domain.repository.BiDashboardRepository;
import com.bluewhale.bi.infrastructure.persistence.mapper.BiDashboardMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiDashboardPo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 大屏仓储实现（MyBatis-Plus，租户级隔离 + 行版本乐观锁）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class BiDashboardRepositoryImpl implements BiDashboardRepository {

    private final BiDashboardMapper dashboardMapper;

    @Override
    public List<BiDashboard> page(String keyword, Integer status, Long folderId, int current, int size) {
        Page<BiDashboardPo> page = dashboardMapper.selectPage(new Page<>(current, size),
                wrapper(keyword, status, folderId));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(String keyword, Integer status, Long folderId) {
        Long total = dashboardMapper.selectCount(wrapper(keyword, status, folderId));
        return total == null ? 0L : total;
    }

    @Override
    public Optional<BiDashboard> findById(Long id) {
        return Optional.ofNullable(dashboardMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<BiDashboard> findByCode(String code) {
        return Optional.ofNullable(dashboardMapper.selectOne(new LambdaQueryWrapper<BiDashboardPo>()
                .eq(BiDashboardPo::getDashboardCode, code))).map(this::toDomain);
    }

    @Override
    public void insert(BiDashboard dashboard) {
        BiDashboardPo po = new BiDashboardPo();
        fill(po, dashboard);
        po.setVersion(1L);
        dashboardMapper.insert(po);
        dashboard.setId(po.getId());
        dashboard.setVersion(po.getVersion());
        dashboard.setCreateTime(po.getCreateTime());
        dashboard.setUpdateTime(po.getUpdateTime());
    }

    @Override
    public boolean update(BiDashboard dashboard) {
        BiDashboardPo po = new BiDashboardPo();
        po.setId(dashboard.getId());
        // @Version 乐观锁：期望值取自读取时的行版本号，CAS 失败返回 0 行
        po.setVersion(dashboard.getVersion());
        fill(po, dashboard);
        int rows = dashboardMapper.updateById(po);
        if (rows == 0) {
            return false;
        }
        dashboard.setVersion(dashboard.getVersion() + 1);
        return true;
    }

    @Override
    public void deleteById(Long id) {
        dashboardMapper.deleteById(id);
    }

    @Override
    public long countByThemeId(Long themeId) {
        if (themeId == null) {
            return 0L;
        }
        Long total = dashboardMapper.selectCount(new LambdaQueryWrapper<BiDashboardPo>()
                .eq(BiDashboardPo::getThemeId, themeId));
        return total == null ? 0L : total;
    }

    @Override
    public long countByFolderId(Long folderId) {
        if (folderId == null) {
            return 0L;
        }
        Long total = dashboardMapper.selectCount(new LambdaQueryWrapper<BiDashboardPo>()
                .eq(BiDashboardPo::getFolderId, folderId));
        return total == null ? 0L : total;
    }

    /**
     * 构造列表查询条件。
     *
     * @param keyword 关键字（编码或名称，可空）
     * @param status 状态过滤（可空）
     * @param folderId 目录过滤（可空）
     * @return 查询条件
     */
    private LambdaQueryWrapper<BiDashboardPo> wrapper(String keyword, Integer status, Long folderId) {
        LambdaQueryWrapper<BiDashboardPo> wrapper = new LambdaQueryWrapper<>();
        if (status != null) {
            wrapper.eq(BiDashboardPo::getStatus, status);
        }
        if (folderId != null) {
            wrapper.eq(BiDashboardPo::getFolderId, folderId);
        }
        if (StringUtils.hasText(keyword)) {
            String like = keyword.trim();
            wrapper.and(inner -> inner.like(BiDashboardPo::getDashboardCode, like)
                    .or().like(BiDashboardPo::getDashboardName, like));
        }
        wrapper.orderByDesc(BiDashboardPo::getId);
        return wrapper;
    }

    /**
     * 实体转领域对象。
     *
     * @param po 实体
     * @return 大屏
     */
    private BiDashboard toDomain(BiDashboardPo po) {
        BiDashboard dashboard = new BiDashboard();
        dashboard.setId(po.getId());
        dashboard.setCode(po.getDashboardCode());
        dashboard.setName(po.getDashboardName());
        dashboard.setLayoutMode(po.getLayoutMode());
        dashboard.setDesignWidth(po.getDesignWidth() == null ? 1920 : po.getDesignWidth());
        dashboard.setDesignHeight(po.getDesignHeight() == null ? 1080 : po.getDesignHeight());
        dashboard.setLayoutJson(po.getLayoutJson());
        dashboard.setThemeId(po.getThemeId());
        dashboard.setFolderId(po.getFolderId());
        dashboard.setStatus(po.getStatus() == null ? 0 : po.getStatus());
        dashboard.setDescription(po.getDescription());
        dashboard.setVersion(po.getVersion() == null ? 1L : po.getVersion());
        dashboard.setCreateTime(po.getCreateTime());
        dashboard.setUpdateTime(po.getUpdateTime());
        return dashboard;
    }

    /**
     * 领域对象写入实体。
     *
     * @param po 实体
     * @param dashboard 大屏
     */
    private void fill(BiDashboardPo po, BiDashboard dashboard) {
        po.setDashboardCode(dashboard.getCode());
        po.setDashboardName(dashboard.getName());
        po.setLayoutMode(dashboard.getLayoutMode());
        po.setDesignWidth(dashboard.getDesignWidth());
        po.setDesignHeight(dashboard.getDesignHeight());
        po.setLayoutJson(dashboard.getLayoutJson());
        po.setThemeId(dashboard.getThemeId());
        po.setFolderId(dashboard.getFolderId());
        po.setStatus(dashboard.getStatus());
        po.setDescription(dashboard.getDescription());
    }
}

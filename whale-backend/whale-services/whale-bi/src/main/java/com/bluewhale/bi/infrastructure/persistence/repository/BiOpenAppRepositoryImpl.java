package com.bluewhale.bi.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.bi.domain.model.BiOpenApp;
import com.bluewhale.bi.domain.repository.BiOpenAppRepository;
import com.bluewhale.bi.infrastructure.persistence.mapper.BiOpenAppMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiOpenAppPo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 开放 API 应用仓储实现。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class BiOpenAppRepositoryImpl implements BiOpenAppRepository {

    private final BiOpenAppMapper openAppMapper;

    @Override
    public List<BiOpenApp> page(String keyword, Integer status, int current, int size) {
        Page<BiOpenAppPo> page = openAppMapper.selectPage(new Page<>(current, size), wrapper(keyword, status));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(String keyword, Integer status) {
        Long total = openAppMapper.selectCount(wrapper(keyword, status));
        return total == null ? 0L : total;
    }

    @Override
    public Optional<BiOpenApp> findById(Long id) {
        return Optional.ofNullable(openAppMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<BiOpenApp> findByAppKey(String appKey) {
        if (!StringUtils.hasText(appKey)) {
            return Optional.empty();
        }
        List<BiOpenAppPo> records = openAppMapper.selectList(new LambdaQueryWrapper<BiOpenAppPo>()
                .eq(BiOpenAppPo::getAppKey, appKey.trim())
                .last("LIMIT 1"));
        return records.isEmpty() ? Optional.empty() : Optional.of(toDomain(records.get(0)));
    }

    @Override
    public void insert(BiOpenApp app) {
        BiOpenAppPo po = new BiOpenAppPo();
        fill(po, app);
        po.setVersion(1L);
        openAppMapper.insert(po);
        app.setId(po.getId());
        app.setVersion(po.getVersion());
        app.setCreateTime(po.getCreateTime());
        app.setUpdateTime(po.getUpdateTime());
    }

    @Override
    public boolean update(BiOpenApp app) {
        BiOpenAppPo po = new BiOpenAppPo();
        po.setId(app.getId());
        po.setVersion(app.getVersion());
        fill(po, app);
        int rows = openAppMapper.updateById(po);
        if (rows == 0) {
            return false;
        }
        app.setVersion(app.getVersion() + 1);
        return true;
    }

    @Override
    public void deleteById(Long id) {
        openAppMapper.deleteById(id);
    }

    /**
     * 构造列表查询条件。
     *
     * @param keyword 关键字（AppKey/应用名称）
     * @param status 状态过滤
     * @return 查询条件
     */
    private LambdaQueryWrapper<BiOpenAppPo> wrapper(String keyword, Integer status) {
        LambdaQueryWrapper<BiOpenAppPo> wrapper = new LambdaQueryWrapper<>();
        if (status != null) {
            wrapper.eq(BiOpenAppPo::getStatus, status);
        }
        if (StringUtils.hasText(keyword)) {
            String like = keyword.trim();
            wrapper.and(inner -> inner.like(BiOpenAppPo::getAppKey, like)
                    .or().like(BiOpenAppPo::getAppName, like));
        }
        wrapper.orderByDesc(BiOpenAppPo::getId);
        return wrapper;
    }

    /**
     * 实体转领域对象。
     *
     * @param po 实体
     * @return 应用
     */
    private BiOpenApp toDomain(BiOpenAppPo po) {
        BiOpenApp app = new BiOpenApp();
        app.setId(po.getId());
        app.setTenantId(po.getTenantId());
        app.setAppKey(po.getAppKey());
        app.setAppName(po.getAppName());
        app.setSecretCipher(po.getSecretCipher());
        app.setMaxScope(po.getMaxScope());
        app.setDatasetWhitelist(po.getDatasetWhitelist());
        app.setRateLimit(po.getRateLimit() == null ? 60 : po.getRateLimit());
        app.setStatus(po.getStatus() == null ? 1 : po.getStatus());
        app.setDescription(po.getDescription());
        app.setVersion(po.getVersion() == null ? 1L : po.getVersion());
        app.setCreateTime(po.getCreateTime());
        app.setUpdateTime(po.getUpdateTime());
        return app;
    }

    /**
     * 领域对象写入实体。
     *
     * @param po 实体
     * @param app 应用
     */
    private void fill(BiOpenAppPo po, BiOpenApp app) {
        po.setAppKey(app.getAppKey());
        po.setAppName(app.getAppName());
        po.setSecretCipher(app.getSecretCipher());
        po.setMaxScope(app.getMaxScope());
        po.setDatasetWhitelist(app.getDatasetWhitelist());
        po.setRateLimit(app.getRateLimit());
        po.setStatus(app.getStatus());
        po.setDescription(app.getDescription());
    }
}

package com.bluewhale.bi.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.bi.domain.model.BiDatasource;
import com.bluewhale.bi.domain.repository.BiDatasourceRepository;
import com.bluewhale.bi.infrastructure.persistence.mapper.BiDatasourceMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiDatasourcePo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * 数据源仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class BiDatasourceRepositoryImpl implements BiDatasourceRepository {

    private final BiDatasourceMapper datasourceMapper;

    @Override
    public List<BiDatasource> page(String keyword, Integer status, int current, int size) {
        Page<BiDatasourcePo> page = datasourceMapper.selectPage(new Page<>(current, size),
                wrapper(keyword, status));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(String keyword, Integer status) {
        Long total = datasourceMapper.selectCount(wrapper(keyword, status));
        return total == null ? 0L : total;
    }

    @Override
    public long countAll() {
        Long total = datasourceMapper.selectCount(null);
        return total == null ? 0L : total;
    }

    @Override
    public Optional<BiDatasource> findById(Long id) {
        return Optional.ofNullable(datasourceMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<BiDatasource> findByCode(String code) {
        return Optional.ofNullable(datasourceMapper.selectOne(new LambdaQueryWrapper<BiDatasourcePo>()
                .eq(BiDatasourcePo::getDatasourceCode, code))).map(this::toDomain);
    }

    @Override
    public List<BiDatasource> listByIds(Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        return datasourceMapper.selectByIds(ids).stream().map(this::toDomain).toList();
    }

    @Override
    public void insert(BiDatasource datasource) {
        BiDatasourcePo po = new BiDatasourcePo();
        fill(po, datasource);
        datasourceMapper.insert(po);
        datasource.setId(po.getId());
        datasource.setCreateTime(po.getCreateTime());
        datasource.setUpdateTime(po.getUpdateTime());
    }

    @Override
    public void update(BiDatasource datasource) {
        BiDatasourcePo po = new BiDatasourcePo();
        po.setId(datasource.getId());
        fill(po, datasource);
        datasourceMapper.updateById(po);
    }

    @Override
    public void deleteById(Long id) {
        datasourceMapper.deleteById(id);
    }

    /**
     * 构造列表查询条件。
     *
     * @param keyword 关键字（编码或名称，可空）
     * @param status 状态过滤（可空）
     * @return 查询条件
     */
    private LambdaQueryWrapper<BiDatasourcePo> wrapper(String keyword, Integer status) {
        LambdaQueryWrapper<BiDatasourcePo> wrapper = new LambdaQueryWrapper<>();
        if (status != null) {
            wrapper.eq(BiDatasourcePo::getStatus, status);
        }
        if (StringUtils.hasText(keyword)) {
            String like = keyword.trim();
            wrapper.and(inner -> inner.like(BiDatasourcePo::getDatasourceCode, like)
                    .or().like(BiDatasourcePo::getDatasourceName, like));
        }
        wrapper.orderByDesc(BiDatasourcePo::getId);
        return wrapper;
    }

    /**
     * 实体转领域对象。
     *
     * @param po 实体
     * @return 数据源
     */
    private BiDatasource toDomain(BiDatasourcePo po) {
        BiDatasource datasource = new BiDatasource();
        datasource.setId(po.getId());
        datasource.setCode(po.getDatasourceCode());
        datasource.setName(po.getDatasourceName());
        datasource.setType(po.getType());
        datasource.setDialect(po.getDialect());
        datasource.setHost(po.getHost());
        datasource.setPort(po.getPort() == null ? 0 : po.getPort());
        datasource.setDatabaseName(po.getDbName());
        datasource.setUsername(po.getUsername());
        datasource.setPasswordCipher(po.getPasswordCipher());
        datasource.setPoolJson(po.getPoolJson());
        datasource.setStatus(po.getStatus() == null ? 1 : po.getStatus());
        datasource.setDescription(po.getDescription());
        datasource.setCreateTime(po.getCreateTime());
        datasource.setUpdateTime(po.getUpdateTime());
        return datasource;
    }

    /**
     * 领域对象写入实体。
     *
     * @param po 实体
     * @param datasource 数据源
     */
    private void fill(BiDatasourcePo po, BiDatasource datasource) {
        po.setDatasourceCode(datasource.getCode());
        po.setDatasourceName(datasource.getName());
        po.setType(datasource.getType());
        po.setDialect(datasource.getDialect());
        po.setHost(datasource.getHost());
        po.setPort(datasource.getPort());
        po.setDbName(datasource.getDatabaseName());
        po.setUsername(datasource.getUsername());
        po.setPasswordCipher(datasource.getPasswordCipher());
        po.setPoolJson(datasource.getPoolJson());
        po.setStatus(datasource.getStatus());
        po.setDescription(datasource.getDescription());
    }
}

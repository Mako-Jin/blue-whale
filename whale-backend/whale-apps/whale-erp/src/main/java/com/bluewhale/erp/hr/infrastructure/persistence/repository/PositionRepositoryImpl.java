package com.bluewhale.erp.hr.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.Position;
import com.bluewhale.erp.hr.domain.repository.PositionRepository;
import com.bluewhale.erp.hr.infrastructure.persistence.entity.PositionEntity;
import com.bluewhale.erp.hr.infrastructure.persistence.mapper.PositionMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 岗位职级仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class PositionRepositoryImpl implements PositionRepository {

    private final PositionMapper positionMapper;

    @Override
    public List<Position> page(HrQuery query) {
        Page<PositionEntity> page = positionMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)), filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(HrQuery query) {
        return positionMapper.selectCount(filter(query));
    }

    @Override
    public Optional<Position> findById(Long id) {
        return Optional.ofNullable(positionMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<Position> findByCode(String positionCode) {
        return Optional.ofNullable(positionMapper.selectOne(new LambdaQueryWrapper<PositionEntity>()
                .eq(PositionEntity::getPositionCode, positionCode)
                .last("limit 1"))).map(this::toDomain);
    }

    @Override
    public void insert(Position position) {
        PositionEntity entity = new PositionEntity();
        fill(entity, position);
        positionMapper.insert(entity);
        position.setId(entity.getId());
    }

    @Override
    public void update(Position position) {
        PositionEntity entity = new PositionEntity();
        entity.setId(position.getId());
        entity.setPositionName(position.getPositionName());
        entity.setJobLevel(position.getJobLevel());
        entity.setJobFamily(position.getJobFamily());
        entity.setOrgCode(position.getOrgCode());
        entity.setStatus(position.getStatus());
        entity.setRemark(position.getRemark());
        positionMapper.updateById(entity);
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<PositionEntity> filter(HrQuery query) {
        LambdaQueryWrapper<PositionEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(w -> w.like(PositionEntity::getPositionCode, query.getKeyword())
                    .or().like(PositionEntity::getPositionName, query.getKeyword()));
        }
        if (StringUtils.hasText(query.getStatus())) {
            wrapper.eq(PositionEntity::getStatus, query.getStatus());
        }
        if (StringUtils.hasText(query.getOrgCode())) {
            wrapper.eq(PositionEntity::getOrgCode, query.getOrgCode());
        }
        return wrapper.orderByAsc(PositionEntity::getPositionCode);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private Position toDomain(PositionEntity entity) {
        Position position = new Position();
        position.setId(entity.getId());
        position.setPositionCode(entity.getPositionCode());
        position.setPositionName(entity.getPositionName());
        position.setJobLevel(entity.getJobLevel());
        position.setJobFamily(entity.getJobFamily());
        position.setOrgCode(entity.getOrgCode());
        position.setStatus(entity.getStatus());
        position.setRemark(entity.getRemark());
        return position;
    }

    /**
     * 领域模型写入实体。
     *
     * @param entity   实体
     * @param position 领域模型
     */
    private void fill(PositionEntity entity, Position position) {
        entity.setPositionCode(position.getPositionCode());
        entity.setPositionName(position.getPositionName());
        entity.setJobLevel(position.getJobLevel());
        entity.setJobFamily(position.getJobFamily());
        entity.setOrgCode(position.getOrgCode());
        entity.setStatus(position.getStatus());
        entity.setRemark(position.getRemark());
    }
}

package com.bluewhale.erp.hr.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.hr.domain.model.Headcount;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.repository.HeadcountRepository;
import com.bluewhale.erp.hr.infrastructure.persistence.entity.HeadcountEntity;
import com.bluewhale.erp.hr.infrastructure.persistence.mapper.HeadcountMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 人力编制仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class HeadcountRepositoryImpl implements HeadcountRepository {

    private final HeadcountMapper headcountMapper;

    @Override
    public List<Headcount> page(HrQuery query) {
        Page<HeadcountEntity> page = headcountMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)), filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(HrQuery query) {
        return headcountMapper.selectCount(filter(query));
    }

    @Override
    public Optional<Headcount> findById(Long id) {
        return Optional.ofNullable(headcountMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<Headcount> findByOrgAndPosition(String orgCode, String position) {
        return Optional.ofNullable(headcountMapper.selectOne(new LambdaQueryWrapper<HeadcountEntity>()
                .eq(HeadcountEntity::getOrgCode, orgCode)
                .eq(HeadcountEntity::getPosition, position)
                .last("limit 1"))).map(this::toDomain);
    }

    @Override
    public void insert(Headcount headcount) {
        HeadcountEntity entity = new HeadcountEntity();
        fill(entity, headcount);
        headcountMapper.insert(entity);
        headcount.setId(entity.getId());
    }

    @Override
    public void update(Headcount headcount) {
        HeadcountEntity entity = new HeadcountEntity();
        entity.setId(headcount.getId());
        entity.setPlannedCount(headcount.getPlannedCount());
        entity.setStatus(headcount.getStatus());
        entity.setRemark(headcount.getRemark());
        headcountMapper.updateById(entity);
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<HeadcountEntity> filter(HrQuery query) {
        LambdaQueryWrapper<HeadcountEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(w -> w.like(HeadcountEntity::getOrgCode, query.getKeyword())
                    .or().like(HeadcountEntity::getPosition, query.getKeyword()));
        }
        if (StringUtils.hasText(query.getStatus())) {
            wrapper.eq(HeadcountEntity::getStatus, query.getStatus());
        }
        return wrapper.orderByAsc(HeadcountEntity::getOrgCode).orderByAsc(HeadcountEntity::getPosition);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private Headcount toDomain(HeadcountEntity entity) {
        Headcount headcount = new Headcount();
        headcount.setId(entity.getId());
        headcount.setOrgCode(entity.getOrgCode());
        headcount.setPosition(entity.getPosition());
        headcount.setPlannedCount(entity.getPlannedCount());
        headcount.setStatus(entity.getStatus());
        headcount.setRemark(entity.getRemark());
        return headcount;
    }

    /**
     * 领域模型写入实体。
     *
     * @param entity    实体
     * @param headcount 领域模型
     */
    private void fill(HeadcountEntity entity, Headcount headcount) {
        entity.setOrgCode(headcount.getOrgCode());
        entity.setPosition(headcount.getPosition());
        entity.setPlannedCount(headcount.getPlannedCount());
        entity.setStatus(headcount.getStatus());
        entity.setRemark(headcount.getRemark());
    }
}

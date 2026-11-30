package com.bluewhale.erp.hr.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.erp.hr.domain.model.Offer;
import com.bluewhale.erp.hr.domain.repository.OfferRepository;
import com.bluewhale.erp.hr.infrastructure.persistence.entity.OfferEntity;
import com.bluewhale.erp.hr.infrastructure.persistence.mapper.OfferMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

import java.util.Optional;

/**
 * 招聘录用 Offer 仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class OfferRepositoryImpl implements OfferRepository {

    private final OfferMapper offerMapper;

    @Override
    public Optional<Offer> findById(Long id) {
        return Optional.ofNullable(offerMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<Offer> findByCandidateId(Long candidateId) {
        return Optional.ofNullable(offerMapper.selectOne(new LambdaQueryWrapper<OfferEntity>()
                .eq(OfferEntity::getCandidateId, candidateId)
                .last("limit 1"))).map(this::toDomain);
    }

    @Override
    public void insert(Offer offer) {
        OfferEntity entity = new OfferEntity();
        fill(entity, offer);
        offerMapper.insert(entity);
        offer.setId(entity.getId());
    }

    @Override
    public void update(Offer offer) {
        OfferEntity entity = new OfferEntity();
        entity.setId(offer.getId());
        entity.setStatus(offer.getStatus());
        offerMapper.updateById(entity);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private Offer toDomain(OfferEntity entity) {
        Offer offer = new Offer();
        offer.setId(entity.getId());
        offer.setCandidateId(entity.getCandidateId());
        offer.setOrgCode(entity.getOrgCode());
        offer.setPosition(entity.getPosition());
        offer.setMonthlySalary(entity.getMonthlySalary());
        offer.setExpectedHireDate(entity.getExpectedHireDate());
        offer.setProbationMonths(entity.getProbationMonths());
        offer.setStatus(entity.getStatus());
        offer.setRemark(entity.getRemark());
        return offer;
    }

    /**
     * 领域模型写入实体。
     *
     * @param entity 实体
     * @param offer  领域模型
     */
    private void fill(OfferEntity entity, Offer offer) {
        entity.setCandidateId(offer.getCandidateId());
        entity.setOrgCode(offer.getOrgCode());
        entity.setPosition(offer.getPosition());
        entity.setMonthlySalary(offer.getMonthlySalary());
        entity.setExpectedHireDate(offer.getExpectedHireDate());
        entity.setProbationMonths(offer.getProbationMonths());
        entity.setStatus(offer.getStatus());
        entity.setRemark(offer.getRemark());
    }
}

package com.bluewhale.erp.hr.domain.repository;

import com.bluewhale.erp.hr.domain.model.Offer;

import java.util.Optional;

/**
 * 招聘录用 Offer 仓储。
 *
 * @author BlueWhale
 */
public interface OfferRepository {

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return Offer
     */
    Optional<Offer> findById(Long id);

    /**
     * 按候选人查询（每个候选人最多一条 Offer）。
     *
     * @param candidateId 候选人主键
     * @return Offer
     */
    Optional<Offer> findByCandidateId(Long candidateId);

    /**
     * 新增 Offer。
     *
     * @param offer Offer
     */
    void insert(Offer offer);

    /**
     * 更新 Offer 状态。
     *
     * @param offer Offer
     */
    void update(Offer offer);
}

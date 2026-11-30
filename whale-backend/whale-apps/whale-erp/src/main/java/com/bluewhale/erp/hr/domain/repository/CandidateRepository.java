package com.bluewhale.erp.hr.domain.repository;

import com.bluewhale.erp.hr.domain.model.Candidate;
import com.bluewhale.erp.hr.domain.model.HrQuery;

import java.util.List;
import java.util.Optional;

/**
 * 招聘候选人仓储。
 *
 * @author BlueWhale
 */
public interface CandidateRepository {

    /**
     * 分页查询候选人。
     *
     * @param query 查询条件
     * @return 候选人列表
     */
    List<Candidate> page(HrQuery query);

    /**
     * 统计候选人数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(HrQuery query);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 候选人
     */
    Optional<Candidate> findById(Long id);

    /**
     * 按候选人编号查询。
     *
     * @param candidateNo 候选人编号
     * @return 候选人
     */
    Optional<Candidate> findByCandidateNo(String candidateNo);

    /**
     * 生成下一个候选人编号。
     *
     * @return 候选人编号
     */
    String nextCandidateNo();

    /**
     * 新增候选人。
     *
     * @param candidate 候选人
     */
    void insert(Candidate candidate);

    /**
     * 更新候选人。
     *
     * @param candidate 候选人
     */
    void update(Candidate candidate);
}

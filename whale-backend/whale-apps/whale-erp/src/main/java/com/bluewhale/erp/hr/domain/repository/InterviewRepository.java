package com.bluewhale.erp.hr.domain.repository;

import com.bluewhale.erp.hr.domain.model.Interview;

import java.util.List;

/**
 * 招聘面试记录仓储。
 *
 * @author BlueWhale
 */
public interface InterviewRepository {

    /**
     * 查询候选人全部面试记录（按轮次升序）。
     *
     * @param candidateId 候选人主键
     * @return 面试记录列表
     */
    List<Interview> listByCandidateId(Long candidateId);

    /**
     * 生成候选人的下一个面试轮次。
     *
     * @param candidateId 候选人主键
     * @return 轮次
     */
    int nextRoundNo(Long candidateId);

    /**
     * 新增面试记录。
     *
     * @param interview 面试记录
     */
    void insert(Interview interview);
}

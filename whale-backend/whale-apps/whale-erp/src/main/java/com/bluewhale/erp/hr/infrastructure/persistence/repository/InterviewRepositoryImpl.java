package com.bluewhale.erp.hr.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.erp.hr.domain.model.Interview;
import com.bluewhale.erp.hr.domain.repository.InterviewRepository;
import com.bluewhale.erp.hr.infrastructure.persistence.entity.InterviewEntity;
import com.bluewhale.erp.hr.infrastructure.persistence.mapper.InterviewMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * 招聘面试记录仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class InterviewRepositoryImpl implements InterviewRepository {

    private final InterviewMapper interviewMapper;

    @Override
    public List<Interview> listByCandidateId(Long candidateId) {
        return interviewMapper.selectList(new LambdaQueryWrapper<InterviewEntity>()
                        .eq(InterviewEntity::getCandidateId, candidateId)
                        .orderByAsc(InterviewEntity::getRoundNo))
                .stream().map(this::toDomain).toList();
    }

    @Override
    public int nextRoundNo(Long candidateId) {
        long existing = interviewMapper.selectCount(new LambdaQueryWrapper<InterviewEntity>()
                .eq(InterviewEntity::getCandidateId, candidateId));
        return (int) existing + 1;
    }

    @Override
    public void insert(Interview interview) {
        InterviewEntity entity = new InterviewEntity();
        entity.setCandidateId(interview.getCandidateId());
        entity.setRoundNo(interview.getRoundNo());
        entity.setInterviewer(interview.getInterviewer());
        entity.setInterviewTime(interview.getInterviewTime());
        entity.setResult(interview.getResult());
        entity.setScore(interview.getScore());
        entity.setComment(interview.getComment());
        interviewMapper.insert(entity);
        interview.setId(entity.getId());
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private Interview toDomain(InterviewEntity entity) {
        Interview interview = new Interview();
        interview.setId(entity.getId());
        interview.setCandidateId(entity.getCandidateId());
        interview.setRoundNo(entity.getRoundNo());
        interview.setInterviewer(entity.getInterviewer());
        interview.setInterviewTime(entity.getInterviewTime());
        interview.setResult(entity.getResult());
        interview.setScore(entity.getScore());
        interview.setComment(entity.getComment());
        return interview;
    }
}

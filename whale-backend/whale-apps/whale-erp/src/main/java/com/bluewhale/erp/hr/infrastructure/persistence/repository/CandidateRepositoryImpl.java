package com.bluewhale.erp.hr.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.hr.domain.model.Candidate;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.repository.CandidateRepository;
import com.bluewhale.erp.hr.infrastructure.persistence.entity.CandidateEntity;
import com.bluewhale.erp.hr.infrastructure.persistence.mapper.CandidateMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Optional;

/**
 * 招聘候选人仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class CandidateRepositoryImpl implements CandidateRepository {

    /** 候选人编号前缀 */
    private static final String NO_PREFIX = "RC-";

    /** 候选人编号日期格式 */
    private static final DateTimeFormatter NO_DATE_FORMATTER = DateTimeFormatter.ofPattern("yyyyMMdd");

    private final CandidateMapper candidateMapper;

    @Override
    public List<Candidate> page(HrQuery query) {
        Page<CandidateEntity> page = candidateMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)), filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(HrQuery query) {
        return candidateMapper.selectCount(filter(query));
    }

    @Override
    public Optional<Candidate> findById(Long id) {
        return Optional.ofNullable(candidateMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<Candidate> findByCandidateNo(String candidateNo) {
        return Optional.ofNullable(candidateMapper.selectOne(new LambdaQueryWrapper<CandidateEntity>()
                .eq(CandidateEntity::getCandidateNo, candidateNo)
                .last("limit 1"))).map(this::toDomain);
    }

    @Override
    public String nextCandidateNo() {
        long sequence = candidateMapper.selectCount(null) + 1;
        return String.format("%s%s-%04d", NO_PREFIX, LocalDate.now().format(NO_DATE_FORMATTER), sequence);
    }

    @Override
    public void insert(Candidate candidate) {
        CandidateEntity entity = new CandidateEntity();
        fill(entity, candidate);
        candidateMapper.insert(entity);
        candidate.setId(entity.getId());
    }

    @Override
    public void update(Candidate candidate) {
        CandidateEntity entity = new CandidateEntity();
        entity.setId(candidate.getId());
        fill(entity, candidate);
        candidateMapper.updateById(entity);
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<CandidateEntity> filter(HrQuery query) {
        LambdaQueryWrapper<CandidateEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(w -> w.like(CandidateEntity::getCandidateNo, query.getKeyword())
                    .or().like(CandidateEntity::getName, query.getKeyword())
                    .or().like(CandidateEntity::getPhone, query.getKeyword()));
        }
        if (StringUtils.hasText(query.getStatus())) {
            wrapper.eq(CandidateEntity::getStatus, query.getStatus());
        }
        if (StringUtils.hasText(query.getOrgCode())) {
            wrapper.eq(CandidateEntity::getOrgCode, query.getOrgCode());
        }
        return wrapper.orderByDesc(CandidateEntity::getId);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private Candidate toDomain(CandidateEntity entity) {
        Candidate candidate = new Candidate();
        candidate.setId(entity.getId());
        candidate.setCandidateNo(entity.getCandidateNo());
        candidate.setName(entity.getName());
        candidate.setGender(entity.getGender());
        candidate.setPhone(entity.getPhone());
        candidate.setEmail(entity.getEmail());
        candidate.setApplyPosition(entity.getApplyPosition());
        candidate.setOrgCode(entity.getOrgCode());
        candidate.setSource(entity.getSource());
        candidate.setExpectedSalary(entity.getExpectedSalary());
        candidate.setStatus(entity.getStatus());
        candidate.setRemark(entity.getRemark());
        return candidate;
    }

    /**
     * 领域模型写入实体。
     *
     * @param entity    实体
     * @param candidate 领域模型
     */
    private void fill(CandidateEntity entity, Candidate candidate) {
        entity.setCandidateNo(candidate.getCandidateNo());
        entity.setName(candidate.getName());
        entity.setGender(candidate.getGender());
        entity.setPhone(candidate.getPhone());
        entity.setEmail(candidate.getEmail());
        entity.setApplyPosition(candidate.getApplyPosition());
        entity.setOrgCode(candidate.getOrgCode());
        entity.setSource(candidate.getSource());
        entity.setExpectedSalary(candidate.getExpectedSalary());
        entity.setStatus(candidate.getStatus());
        entity.setRemark(candidate.getRemark());
    }
}

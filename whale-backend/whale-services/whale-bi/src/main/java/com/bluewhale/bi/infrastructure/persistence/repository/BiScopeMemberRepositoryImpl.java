package com.bluewhale.bi.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.bi.domain.model.BiScopeMember;
import com.bluewhale.bi.domain.repository.BiScopeMemberRepository;
import com.bluewhale.bi.infrastructure.persistence.mapper.BiScopeMemberMapper;
import com.bluewhale.bi.infrastructure.persistence.po.BiScopeMemberPo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * 数据集范围映射仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class BiScopeMemberRepositoryImpl implements BiScopeMemberRepository {

    private final BiScopeMemberMapper memberMapper;

    @Override
    public List<BiScopeMember> listByDatasetId(Long datasetId) {
        return memberMapper.selectList(new LambdaQueryWrapper<BiScopeMemberPo>()
                        .eq(BiScopeMemberPo::getDatasetId, datasetId)
                        .orderByAsc(BiScopeMemberPo::getSubjectType)
                        .orderByAsc(BiScopeMemberPo::getSubjectId)
                        .orderByAsc(BiScopeMemberPo::getScopeValue))
                .stream().map(this::toDomain).toList();
    }

    @Override
    public Optional<BiScopeMember> findById(Long id) {
        if (id == null) {
            return Optional.empty();
        }
        return Optional.ofNullable(memberMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public boolean exists(Long datasetId, String subjectType, Long subjectId, String scopeValue) {
        Long count = memberMapper.selectCount(new LambdaQueryWrapper<BiScopeMemberPo>()
                .eq(BiScopeMemberPo::getDatasetId, datasetId)
                .eq(BiScopeMemberPo::getSubjectType, subjectType)
                .eq(BiScopeMemberPo::getSubjectId, subjectId)
                .eq(BiScopeMemberPo::getScopeValue, scopeValue));
        return count != null && count > 0;
    }

    @Override
    public List<String> listScopeValues(Long datasetId, Long userId, Collection<Long> deptIds) {
        if (datasetId == null) {
            return List.of();
        }
        LambdaQueryWrapper<BiScopeMemberPo> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(BiScopeMemberPo::getDatasetId, datasetId)
                .and(query -> {
                    query.and(user -> user
                            .eq(BiScopeMemberPo::getSubjectType, BiScopeMember.SUBJECT_USER)
                            .eq(BiScopeMemberPo::getSubjectId, userId));
                    if (deptIds != null && !deptIds.isEmpty()) {
                        query.or(dept -> dept
                                .eq(BiScopeMemberPo::getSubjectType, BiScopeMember.SUBJECT_DEPT)
                                .in(BiScopeMemberPo::getSubjectId, deptIds));
                    }
                })
                .select(BiScopeMemberPo::getScopeValue)
                .orderByAsc(BiScopeMemberPo::getScopeValue);
        return memberMapper.selectList(wrapper).stream()
                .map(BiScopeMemberPo::getScopeValue)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
    }

    @Override
    public void insert(BiScopeMember member) {
        BiScopeMemberPo po = new BiScopeMemberPo();
        fill(po, member);
        memberMapper.insert(po);
        member.setId(po.getId());
    }

    @Override
    public void update(BiScopeMember member) {
        BiScopeMemberPo po = new BiScopeMemberPo();
        po.setId(member.getId());
        fill(po, member);
        memberMapper.updateById(po);
    }

    @Override
    public void deleteById(Long id) {
        memberMapper.deletePhysicallyById(id);
    }

    @Override
    public void deleteByDatasetId(Long datasetId) {
        memberMapper.deletePhysicallyByDatasetId(datasetId);
    }

    /**
     * 实体转领域对象。
     *
     * @param po 实体
     * @return 映射
     */
    private BiScopeMember toDomain(BiScopeMemberPo po) {
        BiScopeMember member = new BiScopeMember();
        member.setId(po.getId());
        member.setDatasetId(po.getDatasetId());
        member.setSubjectType(po.getSubjectType());
        member.setSubjectId(po.getSubjectId());
        member.setScopeValue(po.getScopeValue());
        member.setRemark(po.getRemark());
        member.setUpdateTime(po.getUpdateTime());
        return member;
    }

    /**
     * 领域对象写入实体。
     *
     * @param po 实体
     * @param member 映射
     */
    private void fill(BiScopeMemberPo po, BiScopeMember member) {
        po.setDatasetId(member.getDatasetId());
        po.setSubjectType(member.getSubjectType());
        po.setSubjectId(member.getSubjectId());
        po.setScopeValue(member.getScopeValue());
        po.setRemark(member.getRemark());
    }
}

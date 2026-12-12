package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.command.ScopeMemberSaveCommand;
import com.bluewhale.bi.application.service.BiScopeMemberService;
import com.bluewhale.bi.application.view.ScopeMemberView;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.model.BiScopeMember;
import com.bluewhale.bi.domain.repository.BiDatasetRepository;
import com.bluewhale.bi.domain.repository.BiScopeMemberRepository;
import com.bluewhale.bi.domain.scope.BiScopeRules;
import com.bluewhale.common.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Locale;

/**
 * CUSTOM 行级范围映射用例实现。
 *
 * <p>维护侧只做配置校验；取数侧的「没命中即恒假」由 {@code BiScopeSupport} 保证。
 * 两侧共用同一张表，避免维护一套、生效另一套。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class BiScopeMemberServiceImpl implements BiScopeMemberService {

    /** 范围值最大长度（与建表一致） */
    private static final int MAX_SCOPE_VALUE_LENGTH = 128;

    private final BiScopeMemberRepository memberRepository;

    private final BiDatasetRepository datasetRepository;

    @Override
    public List<ScopeMemberView> list(Long datasetId) {
        TenantContext.requireId();
        BiDataset dataset = requireDataset(datasetId);
        return memberRepository.listByDatasetId(dataset.getId()).stream().map(this::toView).toList();
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ScopeMemberView create(ScopeMemberSaveCommand command) {
        TenantContext.requireId();
        BiDataset dataset = requireCustomDataset(command.getDatasetId());
        BiScopeMember member = new BiScopeMember();
        member.setDatasetId(dataset.getId());
        apply(member, command);
        if (memberRepository.exists(member.getDatasetId(), member.getSubjectType(),
                member.getSubjectId(), member.getScopeValue())) {
            throw BiErrorCode.exception(BiErrorCode.SCOPE_MEMBER_DUPLICATE,
                    member.getSubjectType() + ":" + member.getSubjectId() + " → " + member.getScopeValue());
        }
        memberRepository.insert(member);
        return toView(member);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ScopeMemberView update(Long id, ScopeMemberSaveCommand command) {
        TenantContext.requireId();
        BiScopeMember member = requireMember(id);
        requireCustomDataset(member.getDatasetId());
        String previousType = member.getSubjectType();
        Long previousSubject = member.getSubjectId();
        String previousValue = member.getScopeValue();
        apply(member, command);
        boolean changed = !member.getSubjectType().equals(previousType)
                || !member.getSubjectId().equals(previousSubject)
                || !member.getScopeValue().equals(previousValue);
        if (changed && memberRepository.exists(member.getDatasetId(), member.getSubjectType(),
                member.getSubjectId(), member.getScopeValue())) {
            throw BiErrorCode.exception(BiErrorCode.SCOPE_MEMBER_DUPLICATE,
                    member.getSubjectType() + ":" + member.getSubjectId() + " → " + member.getScopeValue());
        }
        memberRepository.update(member);
        return toView(member);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void delete(Long id) {
        TenantContext.requireId();
        BiScopeMember member = requireMember(id);
        memberRepository.deleteById(member.getId());
    }

    /**
     * 校验命令并写入映射对象。
     *
     * @param member 映射
     * @param command 命令
     * @throws com.bluewhale.common.core.exception.BizException 主体或范围值非法
     */
    private void apply(BiScopeMember member, ScopeMemberSaveCommand command) {
        String subjectType = command.getSubjectType() == null
                ? "" : command.getSubjectType().trim().toUpperCase(Locale.ROOT);
        if (!BiScopeMember.SUBJECT_USER.equals(subjectType) && !BiScopeMember.SUBJECT_DEPT.equals(subjectType)) {
            throw BiErrorCode.exception(BiErrorCode.SCOPE_MEMBER_INVALID, "主体类型=" + command.getSubjectType());
        }
        Long subjectId = command.getSubjectId();
        if (subjectId == null || subjectId <= 0) {
            throw BiErrorCode.exception(BiErrorCode.SCOPE_MEMBER_INVALID, "主体ID=" + subjectId);
        }
        String scopeValue = command.getScopeValue() == null ? "" : command.getScopeValue().trim();
        if (scopeValue.isEmpty() || scopeValue.length() > MAX_SCOPE_VALUE_LENGTH) {
            throw BiErrorCode.exception(BiErrorCode.SCOPE_MEMBER_INVALID, "范围值=" + command.getScopeValue());
        }
        member.setSubjectType(subjectType);
        member.setSubjectId(subjectId);
        member.setScopeValue(scopeValue);
        member.setRemark(StringUtils.hasText(command.getRemark()) ? command.getRemark().trim() : null);
    }

    /**
     * 按主键加载映射。
     *
     * @param id 主键
     * @return 映射
     * @throws com.bluewhale.common.core.exception.BizException 不存在
     */
    private BiScopeMember requireMember(Long id) {
        if (id == null) {
            throw BiErrorCode.exception(BiErrorCode.SCOPE_MEMBER_NOT_FOUND);
        }
        return memberRepository.findById(id)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.SCOPE_MEMBER_NOT_FOUND));
    }

    /**
     * 按主键加载数据集。
     *
     * @param datasetId 数据集主键
     * @return 数据集
     * @throws com.bluewhale.common.core.exception.BizException 不存在
     */
    private BiDataset requireDataset(Long datasetId) {
        if (datasetId == null) {
            throw BiErrorCode.exception(BiErrorCode.DATASET_NOT_FOUND);
        }
        return datasetRepository.findById(datasetId)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DATASET_NOT_FOUND));
    }

    /**
     * 加载并校验「数据集范围为 CUSTOM 且声明了范围列」。
     *
     * @param datasetId 数据集主键
     * @return 数据集
     * @throws com.bluewhale.common.core.exception.BizException 范围类型不是 CUSTOM 或缺少范围列
     */
    private BiDataset requireCustomDataset(Long datasetId) {
        BiDataset dataset = requireDataset(datasetId);
        if (!BiScopeRules.CUSTOM.equals(BiScopeRules.normalizeScopeType(dataset.getScopeType()))) {
            throw BiErrorCode.exception(BiErrorCode.SCOPE_DATASET_NOT_CUSTOM, dataset.getCode());
        }
        if (!StringUtils.hasText(dataset.getScopeColumn())) {
            throw BiErrorCode.exception(BiErrorCode.SCOPE_COLUMN_REQUIRED, BiScopeRules.CUSTOM);
        }
        return dataset;
    }

    /**
     * 领域对象转视图。
     *
     * @param member 映射
     * @return 视图
     */
    private ScopeMemberView toView(BiScopeMember member) {
        ScopeMemberView view = new ScopeMemberView();
        view.setId(member.getId());
        view.setDatasetId(member.getDatasetId());
        view.setSubjectType(member.getSubjectType());
        view.setSubjectId(member.getSubjectId());
        view.setScopeValue(member.getScopeValue());
        view.setRemark(member.getRemark());
        view.setUpdateTime(member.getUpdateTime());
        return view;
    }
}

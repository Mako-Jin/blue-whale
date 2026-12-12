package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.command.ScopeMemberSaveCommand;
import com.bluewhale.bi.application.view.ScopeMemberView;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.model.BiScopeMember;
import com.bluewhale.bi.domain.repository.BiDatasetRepository;
import com.bluewhale.bi.domain.repository.BiScopeMemberRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.tenant.TenantContext;
import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * CUSTOM 范围映射维护单测：范围类型门槛、去重、归一化与级联口径。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class BiScopeMemberServiceImplTest {

    /** 数据集 ID */
    private static final long DATASET_ID = 1088L;

    /** 映射 ID */
    private static final long MEMBER_ID = 2088L;

    @Mock
    private BiScopeMemberRepository memberRepository;

    @Mock
    private BiDatasetRepository datasetRepository;

    private BiScopeMemberServiceImpl service;

    @BeforeEach
    void setUp() {
        TenantContext.set(1L);
        service = new BiScopeMemberServiceImpl(memberRepository, datasetRepository);
    }

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    @Test
    @DisplayName("非 CUSTOM 数据集拒绝维护映射")
    void shouldRejectNonCustomDataset() {
        when(datasetRepository.findById(DATASET_ID)).thenReturn(Optional.of(dataset("TENANT")));

        BizException exception = assertThrows(BizException.class,
                () -> service.create(command("USER", 9001L, "2001")));
        assertEquals(BiErrorCode.SCOPE_DATASET_NOT_CUSTOM, exception.getCode());
        verify(memberRepository, never()).insert(any());
    }

    @Test
    @DisplayName("新增映射归一化主体类型与范围值，重复配置拒绝")
    void shouldCreateNormalizedMember() {
        when(datasetRepository.findById(DATASET_ID)).thenReturn(Optional.of(dataset("CUSTOM")));
        when(memberRepository.exists(DATASET_ID, "USER", 9001L, "2001")).thenReturn(false);

        ScopeMemberView view = service.create(command(" user ", 9001L, " 2001 "));

        ArgumentCaptor<BiScopeMember> captor = ArgumentCaptor.forClass(BiScopeMember.class);
        verify(memberRepository).insert(captor.capture());
        assertEquals("USER", captor.getValue().getSubjectType());
        assertEquals("2001", captor.getValue().getScopeValue());
        assertEquals("USER", view.getSubjectType());
        assertEquals("2001", view.getScopeValue());

        when(memberRepository.exists(DATASET_ID, "USER", 9001L, "2001")).thenReturn(true);
        BizException duplicate = assertThrows(BizException.class,
                () -> service.create(command("USER", 9001L, "2001")));
        assertEquals(BiErrorCode.SCOPE_MEMBER_DUPLICATE, duplicate.getCode());
    }

    @Test
    @DisplayName("写入命令放行主体类型的大小写与前后空格，由服务层统一归一化")
    void shouldAcceptCaseAndWhitespaceInBeanValidation() {
        ScopeMemberSaveCommand command = command(" user ", 9001L, " 2001 ");
        try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
            assertTrue(factory.getValidator().validate(command).isEmpty());
        }
    }

    @Test
    @DisplayName("主体 ID 非正数按配置非法拒绝")
    void shouldRejectInvalidSubjectId() {
        when(datasetRepository.findById(DATASET_ID)).thenReturn(Optional.of(dataset("CUSTOM")));

        BizException exception = assertThrows(BizException.class,
                () -> service.create(command("USER", 0L, "2001")));
        assertEquals(BiErrorCode.SCOPE_MEMBER_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("编辑映射忽略命令里的数据集，原值不变时不触发重复校验")
    void shouldUpdateWithoutMovingDataset() {
        BiScopeMember existing = member(MEMBER_ID, "USER", 9001L, "2001");
        when(memberRepository.findById(MEMBER_ID)).thenReturn(Optional.of(existing));
        when(datasetRepository.findById(DATASET_ID)).thenReturn(Optional.of(dataset("CUSTOM")));

        ScopeMemberSaveCommand command = command("USER", 9001L, "2001");
        command.setDatasetId(9999L);
        command.setRemark("销售一部");

        ScopeMemberView view = service.update(MEMBER_ID, command);

        verify(memberRepository, never()).exists(any(), any(), any(), any());
        verify(memberRepository).update(existing);
        assertEquals(DATASET_ID, existing.getDatasetId());
        assertEquals("销售一部", view.getRemark());
    }

    @Test
    @DisplayName("编辑改成已存在的组合时拒绝，删除不存在映射报 43111")
    void shouldRejectDuplicateUpdateAndMissingMember() {
        BiScopeMember existing = member(MEMBER_ID, "USER", 9001L, "2001");
        when(memberRepository.findById(MEMBER_ID)).thenReturn(Optional.of(existing));
        when(datasetRepository.findById(DATASET_ID)).thenReturn(Optional.of(dataset("CUSTOM")));
        when(memberRepository.exists(DATASET_ID, "DEPT", 11L, "2001")).thenReturn(true);

        BizException duplicate = assertThrows(BizException.class,
                () -> service.update(MEMBER_ID, command("DEPT", 11L, "2001")));
        assertEquals(BiErrorCode.SCOPE_MEMBER_DUPLICATE, duplicate.getCode());

        when(memberRepository.findById(404L)).thenReturn(Optional.empty());
        BizException missing = assertThrows(BizException.class, () -> service.delete(404L));
        assertEquals(BiErrorCode.SCOPE_MEMBER_NOT_FOUND, missing.getCode());
    }

    @Test
    @DisplayName("列表按数据集查询，命令留空说明写 null")
    void shouldListMembersAndNormalizeBlankRemark() {
        when(datasetRepository.findById(DATASET_ID)).thenReturn(Optional.of(dataset("CUSTOM")));
        when(memberRepository.listByDatasetId(DATASET_ID))
                .thenReturn(List.of(member(MEMBER_ID, "USER", 9001L, "2001")));

        List<ScopeMemberView> views = service.list(DATASET_ID);
        assertEquals(1, views.size());
        assertEquals("2001", views.getFirst().getScopeValue());

        when(memberRepository.exists(DATASET_ID, "USER", 9002L, "2002")).thenReturn(false);
        ScopeMemberSaveCommand command = command("USER", 9002L, "2002");
        command.setRemark("   ");
        service.create(command);
        ArgumentCaptor<BiScopeMember> captor = ArgumentCaptor.forClass(BiScopeMember.class);
        verify(memberRepository).insert(captor.capture());
        assertNull(captor.getValue().getRemark());
    }

    /**
     * 构造命令。
     *
     * @param subjectType 主体类型
     * @param subjectId 主体 ID
     * @param scopeValue 范围值
     * @return 命令
     */
    private ScopeMemberSaveCommand command(String subjectType, Long subjectId, String scopeValue) {
        ScopeMemberSaveCommand command = new ScopeMemberSaveCommand();
        command.setDatasetId(DATASET_ID);
        command.setSubjectType(subjectType);
        command.setSubjectId(subjectId);
        command.setScopeValue(scopeValue);
        return command;
    }

    /**
     * 构造数据集。
     *
     * @param scopeType 范围类型
     * @return 数据集
     */
    private BiDataset dataset(String scopeType) {
        BiDataset dataset = new BiDataset();
        dataset.setId(DATASET_ID);
        dataset.setCode("sales_fact");
        dataset.setScopeType(scopeType);
        dataset.setScopeColumn("CUSTOM".equals(scopeType) ? "customer_id" : null);
        return dataset;
    }

    /**
     * 构造映射。
     *
     * @param id 主键
     * @param subjectType 主体类型
     * @param subjectId 主体 ID
     * @param scopeValue 范围值
     * @return 映射
     */
    private BiScopeMember member(Long id, String subjectType, Long subjectId, String scopeValue) {
        BiScopeMember member = new BiScopeMember();
        member.setId(id);
        member.setDatasetId(DATASET_ID);
        member.setSubjectType(subjectType);
        member.setSubjectId(subjectId);
        member.setScopeValue(scopeValue);
        return member;
    }
}

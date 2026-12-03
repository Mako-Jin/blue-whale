package com.bluewhale.auth.application.service.impl;

import com.bluewhale.auth.application.model.AuthenticatedUser;
import com.bluewhale.auth.application.model.vo.UserEnableRequestVO;
import com.bluewhale.auth.application.port.CurrentUserProvider;
import com.bluewhale.auth.application.service.UserAppService;
import com.bluewhale.auth.domain.aggregate.UserAggregate;
import com.bluewhale.auth.domain.aggregate.UserEnableRequest;
import com.bluewhale.auth.domain.repository.UserEnableRequestRepository;
import com.bluewhale.auth.domain.repository.UserRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.tenant.TenantContext;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 用户启用双人复核应用服务单元测试。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class UserEnableRequestAppServiceImplTest {

    private static final Long TENANT_ID = 1L;

    private static final Long USER_ID = 55L;

    private static final Long REQUESTER_ID = 7L;

    private static final Long REQUEST_ID = 99L;

    @Mock
    private UserEnableRequestRepository requestRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private UserAppService userAppService;

    @Mock
    private CurrentUserProvider currentUserProvider;

    @InjectMocks
    private UserEnableRequestAppServiceImpl service;

    @BeforeEach
    void setUp() {
        TenantContext.set(TENANT_ID);
        lenient().when(currentUserProvider.current()).thenReturn(new AuthenticatedUser(
                TENANT_ID, REQUESTER_ID, "admin", "管理员", Set.of(), true, false));
    }

    @AfterEach
    void tearDown() {
        TenantContext.set(null);
    }

    @Test
    @DisplayName("停用账号提交申请：落库并返回申请 ID")
    void shouldCreatePendingRequest() {
        UserAggregate user = disabledUser();
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user));
        when(requestRepository.findPendingByUserId(USER_ID)).thenReturn(Optional.empty());
        when(requestRepository.save(any())).thenReturn(pending(REQUEST_ID, REQUESTER_ID));

        assertEquals(REQUEST_ID, service.requestEnable(USER_ID, "复岗"));

        verify(requestRepository).save(any());
    }

    @Test
    @DisplayName("启用账号无需申请")
    void shouldRejectRequestForEnabledUser() {
        UserAggregate user = mock(UserAggregate.class);
        when(user.getStatus()).thenReturn(UserAggregate.STATUS_ENABLED);
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user));

        assertThrows(BizException.class, () -> service.requestEnable(USER_ID, null));

        verify(requestRepository, never()).save(any());
    }

    @Test
    @DisplayName("已有待审申请：幂等返回原申请 ID")
    void shouldReturnExistingPendingRequest() {
        UserAggregate user = disabledUser();
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user));
        when(requestRepository.findPendingByUserId(USER_ID))
                .thenReturn(Optional.of(pending(REQUEST_ID, REQUESTER_ID)));

        assertEquals(REQUEST_ID, service.requestEnable(USER_ID, "重复提交"));

        verify(requestRepository, never()).save(any());
    }

    @Test
    @DisplayName("申请人不能自批")
    void shouldRejectSelfApproval() {
        when(requestRepository.findById(REQUEST_ID))
                .thenReturn(Optional.of(pending(REQUEST_ID, REQUESTER_ID)));

        assertThrows(BizException.class, () -> service.approve(REQUEST_ID, "自批"));

        verify(requestRepository, never()).save(any());
        verify(userAppService, never()).enableAfterApproval(anyLong());
    }

    @Test
    @DisplayName("另一管理员批准：状态变更并启用账号")
    void shouldApproveAndEnable() {
        UserEnableRequest request = pending(REQUEST_ID, 8L);
        when(requestRepository.findById(REQUEST_ID)).thenReturn(Optional.of(request));

        service.approve(REQUEST_ID, "同意");

        assertEquals(UserEnableRequest.STATUS_APPROVED, request.getStatus());
        verify(requestRepository).save(request);
        verify(userAppService).enableAfterApproval(USER_ID);
    }

    @Test
    @DisplayName("另一管理员驳回：状态变更且不启用账号")
    void shouldRejectWithoutEnabling() {
        UserEnableRequest request = pending(REQUEST_ID, 8L);
        when(requestRepository.findById(REQUEST_ID)).thenReturn(Optional.of(request));

        service.reject(REQUEST_ID, "材料不足");

        assertEquals(UserEnableRequest.STATUS_REJECTED, request.getStatus());
        verify(requestRepository).save(request);
        verify(userAppService, never()).enableAfterApproval(anyLong());
    }

    @Test
    @DisplayName("分页查询：聚合转视图")
    void shouldMapPageToVo() {
        when(requestRepository.page(1L, 10L, null)).thenReturn(
                new UserEnableRequestRepository.UserEnableRequestPage(
                        List.of(pending(REQUEST_ID, 8L)), 1L));

        PageResult<UserEnableRequestVO> page = service.page(1L, 10L, null);

        assertEquals(1L, page.getTotal());
        assertEquals(REQUEST_ID, page.getRecords().get(0).id());
        assertEquals(USER_ID, page.getRecords().get(0).userId());
    }

    /**
     * 构造停用用户
     *
     * @return 用户聚合
     */
    private UserAggregate disabledUser() {
        UserAggregate user = mock(UserAggregate.class);
        when(user.getStatus()).thenReturn(UserAggregate.STATUS_DISABLED);
        return user;
    }

    /**
     * 构造待审申请
     *
     * @param id          申请 ID
     * @param requesterId 申请人 ID
     * @return 申请聚合
     */
    private UserEnableRequest pending(Long id, Long requesterId) {
        LocalDateTime now = LocalDateTime.now();
        return UserEnableRequest.restore(id, TENANT_ID, USER_ID, UserEnableRequest.STATUS_PENDING,
                "复岗", requesterId, now, null, null, null, now, now);
    }
}

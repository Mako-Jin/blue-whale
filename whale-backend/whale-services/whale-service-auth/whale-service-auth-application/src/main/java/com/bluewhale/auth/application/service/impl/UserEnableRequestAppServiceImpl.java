package com.bluewhale.auth.application.service.impl;

import com.bluewhale.auth.application.model.vo.UserEnableRequestVO;
import com.bluewhale.auth.application.port.CurrentUserProvider;
import com.bluewhale.auth.application.service.UserAppService;
import com.bluewhale.auth.application.service.UserEnableRequestAppService;
import com.bluewhale.auth.domain.aggregate.UserAggregate;
import com.bluewhale.auth.domain.aggregate.UserEnableRequest;
import com.bluewhale.auth.domain.repository.UserEnableRequestRepository;
import com.bluewhale.auth.domain.repository.UserRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * 用户启用双人复核应用服务实现。
 *
 * <p>并发语义：同一用户重复提交由 DB 生成列唯一约束兜底，捕获冲突后回读待审申请；
 * 两名管理员同时批准时均写入 APPROVED 并重复调用一次幂等启用，不会造成状态错乱。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class UserEnableRequestAppServiceImpl implements UserEnableRequestAppService {

    /** 启用申请仓储 */
    private final UserEnableRequestRepository requestRepository;

    /** 用户聚合仓储（校验目标用户存在且当前为停用） */
    private final UserRepository userRepository;

    /** 用户应用服务（批准后执行启用） */
    private final UserAppService userAppService;

    /** 当前登录用户 */
    private final CurrentUserProvider currentUserProvider;

    @Override
    @Transactional(rollbackFor = Exception.class)
    public Long requestEnable(Long userId, String reason) {
        Long requesterId = currentUserProvider.current().userId();
        UserAggregate user = userRepository.findById(userId).orElseThrow(
                () -> new BizException(ErrorCode.NOT_FOUND.getCode(), "auth.user.enable-not-found",
                        "用户不存在：{0}", userId));
        if (user.getStatus() == UserAggregate.STATUS_ENABLED) {
            throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "auth.user.enable-already-enabled",
                    "账号已启用，无需申请");
        }
        return requestRepository.findPendingByUserId(userId)
                .map(UserEnableRequest::getId)
                .orElseGet(() -> createPending(userId, requesterId, reason));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void approve(Long requestId, String remark) {
        UserEnableRequest request = requireRequest(requestId);
        request.approve(currentUserProvider.current().userId(), remark);
        requestRepository.save(request);
        userAppService.enableAfterApproval(request.getUserId());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void reject(Long requestId, String remark) {
        UserEnableRequest request = requireRequest(requestId);
        request.reject(currentUserProvider.current().userId(), remark);
        requestRepository.save(request);
    }

    @Override
    public PageResult<UserEnableRequestVO> page(long current, long size, String status) {
        UserEnableRequestRepository.UserEnableRequestPage page =
                requestRepository.page(current, size, status);
        List<UserEnableRequestVO> records = page.records().stream().map(this::toVo).toList();
        return PageResult.of(records, page.total(), current, size);
    }

    /**
     * 创建待审申请，并对并发重复提交做幂等回读
     *
     * @param userId      待启用用户 ID
     * @param requesterId 申请人 ID
     * @param reason      申请理由
     * @return 申请 ID
     */
    private Long createPending(Long userId, Long requesterId, String reason) {
        try {
            UserEnableRequest saved = requestRepository.save(UserEnableRequest.request(
                    TenantContext.requireId(), userId, requesterId, reason));
            return saved.getId();
        } catch (DuplicateKeyException ex) {
            return requestRepository.findPendingByUserId(userId)
                    .map(UserEnableRequest::getId)
                    .orElseThrow(() -> ex);
        }
    }

    /**
     * 加载申请，不存在时 404
     *
     * @param requestId 申请 ID
     * @return 申请聚合
     */
    private UserEnableRequest requireRequest(Long requestId) {
        return requestRepository.findById(requestId).orElseThrow(
                () -> new BizException(ErrorCode.NOT_FOUND.getCode(), "auth.user.enable-request-not-found",
                        "启用申请不存在：{0}", requestId));
    }

    /**
     * 聚合转视图
     *
     * @param request 申请聚合
     * @return 视图
     */
    private UserEnableRequestVO toVo(UserEnableRequest request) {
        return new UserEnableRequestVO(request.getId(), request.getUserId(), request.getStatus(),
                request.getReason(), request.getRequestedBy(), request.getRequestedAt(),
                request.getDecidedBy(), request.getDecidedAt(), request.getDecisionRemark());
    }
}

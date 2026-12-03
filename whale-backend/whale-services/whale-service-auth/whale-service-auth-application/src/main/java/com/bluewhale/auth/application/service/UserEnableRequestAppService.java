package com.bluewhale.auth.application.service;

import com.bluewhale.auth.application.model.vo.UserEnableRequestVO;
import com.bluewhale.common.core.result.PageResult;

/**
 * 用户启用双人复核应用服务：申请、审批、驳回与分页查询。
 *
 * <p>批准动作在同一事务内更新申请状态并启用账号；申请人与审批人必须是不同管理员。</p>
 *
 * @author BlueWhale
 */
public interface UserEnableRequestAppService {

    /**
     * 提交启用申请（同一用户已有待审申请时幂等返回原申请 ID）
     *
     * @param userId 待启用用户 ID
     * @param reason 申请理由
     * @return 申请 ID
     */
    Long requestEnable(Long userId, String reason);

    /**
     * 批准申请并启用账号
     *
     * @param requestId 申请 ID
     * @param remark    审批意见
     */
    void approve(Long requestId, String remark);

    /**
     * 驳回申请
     *
     * @param requestId 申请 ID
     * @param remark    审批意见
     */
    void reject(Long requestId, String remark);

    /**
     * 分页查询申请
     *
     * @param current 当前页
     * @param size    每页条数
     * @param status  状态过滤（可空）
     * @return 分页结果
     */
    PageResult<UserEnableRequestVO> page(long current, long size, String status);
}

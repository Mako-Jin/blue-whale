package com.bluewhale.auth.domain.repository;

import com.bluewhale.auth.domain.aggregate.UserEnableRequest;

import java.util.List;
import java.util.Optional;

/**
 * 用户启用申请仓储端口。
 *
 * @author BlueWhale
 */
public interface UserEnableRequestRepository {

    /**
     * 保存申请（无 ID 新增，有 ID 更新）
     *
     * @param request 申请聚合
     * @return 回填主键后的聚合
     */
    UserEnableRequest save(UserEnableRequest request);

    /**
     * 按 ID 查询（当前租户内）
     *
     * @param id 主键
     * @return 申请；不存在时返回空
     */
    Optional<UserEnableRequest> findById(Long id);

    /**
     * 查询指定用户当前的待审批申请
     *
     * @param userId 用户 ID
     * @return 待审批申请；不存在时返回空
     */
    Optional<UserEnableRequest> findPendingByUserId(Long userId);

    /**
     * 分页查询申请
     *
     * @param current 当前页
     * @param size    每页条数
     * @param status  状态过滤（可空）
     * @return 分页结果
     */
    UserEnableRequestPage page(long current, long size, String status);

    /**
     * 申请分页结果
     *
     * @param records 当前页
     * @param total   总数
     * @author BlueWhale
     */
    record UserEnableRequestPage(List<UserEnableRequest> records, long total) {
    }
}

package com.bluewhale.auth.starter.assemble;

import com.bluewhale.auth.application.model.command.SaveAbacPolicyCommand;
import com.bluewhale.auth.application.model.vo.AbacPolicySnapshotVO;
import com.bluewhale.auth.application.model.vo.AbacPolicyVO;
import com.bluewhale.auth.interfaces.dto.request.AbacPolicySaveRequest;
import com.bluewhale.auth.interfaces.dto.response.AbacPolicyResponse;
import com.bluewhale.auth.interfaces.dto.response.AbacPolicySnapshotResponse;
import com.bluewhale.common.core.result.PageResult;
import org.mapstruct.Mapper;

import java.util.List;

/**
 * 数据策略接口装配器（ABAC-M1）：request → command，view object → response。
 *
 * @author BlueWhale
 */
@Mapper(componentModel = "spring")
public interface AbacPolicyAssembler {

    /**
     * 保存请求 → 保存命令
     *
     * @param request 保存请求
     * @return 保存命令
     */
    SaveAbacPolicyCommand toCommand(AbacPolicySaveRequest request);

    /**
     * 策略视图对象 → 策略响应
     *
     * @param vo 策略视图对象
     * @return 策略响应
     */
    AbacPolicyResponse toResponse(AbacPolicyVO vo);

    /**
     * 策略快照视图对象 → 快照响应
     *
     * @param vo 策略快照视图对象
     * @return 快照响应
     */
    AbacPolicySnapshotResponse toSnapshotResponse(AbacPolicySnapshotVO vo);

    /**
     * 策略快照视图对象列表 → 快照响应列表
     *
     * @param vos 策略快照视图对象列表
     * @return 快照响应列表
     */
    List<AbacPolicySnapshotResponse> toSnapshotResponses(List<AbacPolicySnapshotVO> vos);

    /**
     * 策略分页 → 策略响应分页
     *
     * @param page 策略分页
     * @return 策略响应分页
     */
    default PageResult<AbacPolicyResponse> toPage(PageResult<AbacPolicyVO> page) {
        return PageResult.of(page.getRecords().stream().map(this::toResponse).toList(),
                page.getTotal(), page.getCurrent(), page.getSize());
    }
}

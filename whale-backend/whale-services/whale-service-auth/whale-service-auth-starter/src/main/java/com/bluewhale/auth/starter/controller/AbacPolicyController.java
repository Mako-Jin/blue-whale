package com.bluewhale.auth.starter.controller;

import com.bluewhale.auth.application.model.command.SaveAbacPolicyCommand;
import com.bluewhale.auth.application.model.query.AbacPolicyPageQuery;
import com.bluewhale.auth.application.model.vo.AbacPolicyVO;
import com.bluewhale.auth.application.service.AbacPolicyAppService;
import com.bluewhale.auth.interfaces.api.AbacPolicyApi;
import com.bluewhale.auth.interfaces.dto.request.AbacPolicySaveRequest;
import com.bluewhale.auth.interfaces.dto.response.AbacPolicyResponse;
import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.auth.starter.assemble.AbacPolicyAssembler;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.query.PageQuery;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 数据策略管理接口实现（Web 适配层，ABAC-M1）：协议适配 + DTO ↔ Command 转换。
 *
 * @author BlueWhale
 */
@RestController
@RequiredArgsConstructor
public class AbacPolicyController implements AbacPolicyApi {

    private final AbacPolicyAppService abacPolicyAppService;
    private final AbacPolicyAssembler abacPolicyAssembler;

    /**
     * 分页查询数据策略
     *
     * @param pageQuery 分页参数
     * @param keyword 关键字
     * @param subjectType 主体类型过滤
     * @param effect 效果过滤
     * @param status 状态过滤
     * @return 策略分页结果
     */
    @Override
    @RequirePermission("sys:auth:abac:list")
    public Result<PageResult<AbacPolicyResponse>> page(PageQuery pageQuery,
                                                       @RequestParam(required = false) String keyword,
                                                       @RequestParam(required = false) String subjectType,
                                                       @RequestParam(required = false) String effect,
                                                       @RequestParam(required = false) Integer status) {
        AbacPolicyPageQuery query = new AbacPolicyPageQuery(pageQuery.getCurrent(), pageQuery.getSize(),
                keyword, subjectType, effect, status);
        return Result.ok(abacPolicyAssembler.toPage(abacPolicyAppService.page(query)));
    }

    /**
     * 查询数据策略详情
     *
     * @param id 主键
     * @return 策略详情
     */
    @Override
    @RequirePermission("sys:auth:abac:list")
    public Result<AbacPolicyResponse> detail(@PathVariable Long id) {
        return Result.ok(abacPolicyAssembler.toResponse(abacPolicyAppService.get(id)));
    }

    /**
     * 新建数据策略
     *
     * @param request 保存请求
     * @return 新建策略
     */
    @Override
    @RequirePermission("sys:auth:abac:edit")
    @AuditLog(operation = "新建数据策略", type = OperateType.CREATE, targetType = "sys_abac_policy")
    public Result<AbacPolicyResponse> create(@Valid @RequestBody AbacPolicySaveRequest request) {
        SaveAbacPolicyCommand command = abacPolicyAssembler.toCommand(request);
        return Result.ok(abacPolicyAssembler.toResponse(abacPolicyAppService.create(command)));
    }

    /**
     * 更新数据策略（策略编码不可变）
     *
     * @param id 主键
     * @param request 保存请求
     * @return 更新后的策略
     */
    @Override
    @RequirePermission("sys:auth:abac:edit")
    @AuditLog(operation = "更新数据策略", type = OperateType.UPDATE, targetType = "sys_abac_policy",
            targetId = "#id")
    public Result<AbacPolicyResponse> update(@PathVariable Long id,
                                             @Valid @RequestBody AbacPolicySaveRequest request) {
        SaveAbacPolicyCommand command = abacPolicyAssembler.toCommand(request);
        AbacPolicyVO vo = abacPolicyAppService.update(id, command);
        return Result.ok(abacPolicyAssembler.toResponse(vo));
    }

    /**
     * 删除数据策略（逻辑删除）
     *
     * @param id 主键
     * @return 操作结果
     */
    @Override
    @RequirePermission("sys:auth:abac:edit")
    @AuditLog(operation = "删除数据策略", type = OperateType.DELETE, targetType = "sys_abac_policy",
            targetId = "#id")
    public Result<Void> delete(@PathVariable Long id) {
        abacPolicyAppService.delete(id);
        return Result.ok();
    }
}

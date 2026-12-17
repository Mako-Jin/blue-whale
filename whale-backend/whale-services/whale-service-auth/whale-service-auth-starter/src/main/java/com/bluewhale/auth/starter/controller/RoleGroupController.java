package com.bluewhale.auth.starter.controller;

import com.bluewhale.auth.application.model.command.CreateRoleGroupCommand;
import com.bluewhale.auth.application.model.command.UpdateRoleGroupCommand;
import com.bluewhale.auth.application.model.vo.RoleGroupVO;
import com.bluewhale.auth.application.service.RoleGroupAppService;
import com.bluewhale.auth.interfaces.api.RoleGroupApi;
import com.bluewhale.auth.interfaces.dto.request.AssignRoleGroupRolesRequest;
import com.bluewhale.auth.interfaces.dto.request.RoleGroupCreateRequest;
import com.bluewhale.auth.interfaces.dto.request.RoleGroupUpdateRequest;
import com.bluewhale.auth.interfaces.dto.response.RoleGroupResponse;
import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.Result;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 角色组接口实现（Web 适配层）：协议适配与 DTO 转换。
 *
 * @author BlueWhale
 */
@RestController
@RequiredArgsConstructor
public class RoleGroupController implements RoleGroupApi {

    private final RoleGroupAppService roleGroupAppService;

    @Override
    @RequirePermission("sys:role:list")
    public Result<List<RoleGroupResponse>> list() {
        List<RoleGroupVO> roleGroupVOList = roleGroupAppService.list();
        List<RoleGroupResponse> roleGroupResponseList = roleGroupVOList.stream().map(RoleGroupController::toResponse).toList();
        return Result.ok(roleGroupResponseList);
    }

    @Override
    @RequirePermission("sys:role:add")
    @AuditLog(operation = "新建角色组", type = OperateType.CREATE, targetType = "sys_role_group")
    public Result<RoleGroupResponse> create(@Valid @RequestBody RoleGroupCreateRequest request) {
        CreateRoleGroupCommand command = new CreateRoleGroupCommand(
            request.getGroupCode(),
            request.getGroupName(),
            request.getDescription(),
            request.getSortNo(),
            request.getStatus()
        );
        RoleGroupVO result = roleGroupAppService.create(command);
        return Result.ok(toResponse(result));
    }

    @Override
    @RequirePermission("sys:role:edit")
    @AuditLog(operation = "编辑角色组", type = OperateType.UPDATE, targetType = "sys_role_group")
    public Result<RoleGroupResponse> update(
        @PathVariable Long id,
        @Valid @RequestBody RoleGroupUpdateRequest request
    ) {
        UpdateRoleGroupCommand command = new UpdateRoleGroupCommand(
            request.getGroupName(),
            request.getDescription(),
            request.getSortNo(),
            request.getStatus()
        );
        RoleGroupVO result = roleGroupAppService.update(id, command);
        return Result.ok(toResponse(result));
    }

    @Override
    @RequirePermission("sys:role:delete")
    @AuditLog(operation = "删除角色组", type = OperateType.DELETE, targetType = "sys_role_group")
    public Result<Void> delete(@PathVariable Long id) {
        roleGroupAppService.delete(id);
        return Result.ok(null);
    }

    @Override
    @RequirePermission("sys:role:list")
    public Result<List<Long>> roleIds(@PathVariable Long id) {
        return Result.ok(roleGroupAppService.listRoleIds(id));
    }

    @Override
    @RequirePermission("sys:role:assign")
    @AuditLog(operation = "设置角色组成员", type = OperateType.UPDATE, targetType = "sys_role_group")
    public Result<Void> assignRoles(
        @PathVariable Long id,
        @Valid @RequestBody AssignRoleGroupRolesRequest request
    ) {
        roleGroupAppService.assignRoles(id, request.getRoleIds());
        return Result.ok(null);
    }

    /**
     * 视图对象转响应 DTO
     *
     * @param vo 视图对象
     * @return 响应 DTO
     */
    private static RoleGroupResponse toResponse(RoleGroupVO vo) {
        RoleGroupResponse response = new RoleGroupResponse();
        response.setId(vo.id());
        response.setGroupCode(vo.groupCode());
        response.setGroupName(vo.groupName());
        response.setDescription(vo.description());
        response.setSortNo(vo.sortNo());
        response.setStatus(vo.status());
        response.setRoleCount(vo.roleCount());
        return response;
    }
}

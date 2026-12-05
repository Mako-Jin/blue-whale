package com.bluewhale.auth.interfaces.api;

import com.bluewhale.auth.interfaces.dto.request.AssignRoleGroupRolesRequest;
import com.bluewhale.auth.interfaces.dto.request.RoleGroupCreateRequest;
import com.bluewhale.auth.interfaces.dto.request.RoleGroupUpdateRequest;
import com.bluewhale.auth.interfaces.dto.response.RoleGroupResponse;
import com.bluewhale.common.core.result.Result;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;

import java.util.List;

/**
 * 角色组 API 契约：组维护与成员（角色）管理。
 *
 * @author BlueWhale
 */
@RequestMapping(path = "/role/v{version}", version = "1")
public interface RoleGroupApi {

    /**
     * 角色组列表
     *
     * @return 角色组列表（含角色数）
     */
    @GetMapping("/groups")
    Result<List<RoleGroupResponse>> list();

    /**
     * 新建角色组
     *
     * @param request 新建请求
     * @return 新建结果
     */
    @PostMapping("/groups")
    Result<RoleGroupResponse> create(@Valid @RequestBody RoleGroupCreateRequest request);

    /**
     * 编辑角色组
     *
     * @param id 角色组 ID
     * @param request 编辑请求
     * @return 编辑结果
     */
    @PutMapping("/groups/{id}")
    Result<RoleGroupResponse> update(@PathVariable Long id,
                                     @Valid @RequestBody RoleGroupUpdateRequest request);

    /**
     * 删除角色组
     *
     * @param id 角色组 ID
     * @return 空结果
     */
    @DeleteMapping("/groups/{id}")
    Result<Void> delete(@PathVariable Long id);

    /**
     * 查询组内角色 ID
     *
     * @param id 角色组 ID
     * @return 角色 ID 列表
     */
    @GetMapping("/groups/{id}/roles")
    Result<List<Long>> roleIds(@PathVariable Long id);

    /**
     * 全量设置组内角色
     *
     * @param id 角色组 ID
     * @param request 角色 ID 列表
     * @return 空结果
     */
    @PostMapping("/groups/{id}/roles")
    Result<Void> assignRoles(@PathVariable Long id,
                             @Valid @RequestBody AssignRoleGroupRolesRequest request);
}

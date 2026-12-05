package com.bluewhale.auth.application.service;

import com.bluewhale.auth.application.model.command.CreateRoleGroupCommand;
import com.bluewhale.auth.application.model.command.UpdateRoleGroupCommand;
import com.bluewhale.auth.application.model.vo.RoleGroupVO;

import java.util.List;

/**
 * 角色组应用服务：组维护与成员（角色）管理。
 *
 * @author BlueWhale
 */
public interface RoleGroupAppService {

    /**
     * 查询当前租户全部角色组
     *
     * @return 角色组列表（含组内角色数）
     */
    List<RoleGroupVO> list();

    /**
     * 新建角色组
     *
     * @param command 新建命令
     * @return 新建结果
     */
    RoleGroupVO create(CreateRoleGroupCommand command);

    /**
     * 编辑角色组
     *
     * @param id 角色组 ID
     * @param command 编辑命令
     * @return 编辑结果
     */
    RoleGroupVO update(Long id, UpdateRoleGroupCommand command);

    /**
     * 删除角色组（组内有角色或被默认角色配置引用时拒绝）
     *
     * @param id 角色组 ID
     */
    void delete(Long id);

    /**
     * 查询组内角色 ID
     *
     * @param id 角色组 ID
     * @return 角色 ID 列表
     */
    List<Long> listRoleIds(Long id);

    /**
     * 全量设置组内角色（禁止三员角色）
     *
     * @param id 角色组 ID
     * @param roleIds 角色 ID 列表
     */
    void assignRoles(Long id, List<Long> roleIds);
}

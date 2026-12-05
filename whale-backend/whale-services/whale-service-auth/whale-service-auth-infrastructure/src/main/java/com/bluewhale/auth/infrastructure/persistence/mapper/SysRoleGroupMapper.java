package com.bluewhale.auth.infrastructure.persistence.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.auth.infrastructure.persistence.po.SysRoleGroupPo;
import org.apache.ibatis.annotations.Mapper;

/**
 * 角色组 Mapper
 *
 * @author BlueWhale
 */
@Mapper
public interface SysRoleGroupMapper extends BaseMapper<SysRoleGroupPo> {
}

package com.bluewhale.auth.infrastructure.persistence.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.auth.infrastructure.persistence.po.SysAbacPolicyPo;
import org.apache.ibatis.annotations.Mapper;

/**
 * 数据策略 Mapper。
 *
 * @author BlueWhale
 */
@Mapper
public interface SysAbacPolicyMapper extends BaseMapper<SysAbacPolicyPo> {
}

package com.bluewhale.farm.infrastructure.persistence.mapper;

import com.baomidou.mybatisplus.annotation.InterceptorIgnore;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.farm.infrastructure.persistence.entity.CropEntity;

/**
 * 作物目录 Mapper。
 *
 * <p>目录是平台级共享资源，显式忽略租户插件，避免各租户各建一份。</p>
 *
 * @author BlueWhale
 */
@InterceptorIgnore(tenantLine = "true")
public interface CropMapper extends BaseMapper<CropEntity> {
}

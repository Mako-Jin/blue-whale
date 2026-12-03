package com.bluewhale.map.mapper;

import com.baomidou.mybatisplus.annotation.InterceptorIgnore;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.map.entity.MapAccessSetting;

/**
 * 调用方访问配置 Mapper。
 *
 * <p>表无 tenant_id，屏蔽租户插件。</p>
 *
 * @author BlueWhale
 */
@InterceptorIgnore(tenantLine = "true")
public interface MapAccessSettingMapper extends BaseMapper<MapAccessSetting> {
}

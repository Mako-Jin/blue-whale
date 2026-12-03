package com.bluewhale.map.mapper;

import com.baomidou.mybatisplus.annotation.InterceptorIgnore;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.bluewhale.map.entity.MapProviderSetting;

/**
 * 供应商接入配置 Mapper。
 *
 * <p>表无 tenant_id，屏蔽租户插件，避免自动追加条件导致 Unknown column。</p>
 *
 * @author BlueWhale
 */
@InterceptorIgnore(tenantLine = "true")
public interface MapProviderSettingMapper extends BaseMapper<MapProviderSetting> {
}

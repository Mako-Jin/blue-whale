package com.bluewhale.map.service;

import com.bluewhale.map.config.MapProperties;
import com.bluewhale.map.dto.MapProviderSettingSaveRequest;
import com.bluewhale.map.vo.MapProviderSettingVO;

import java.util.List;

/**
 * 地图供应商接入配置服务。
 *
 * <p>配置是平台级共享的：全租户一套 Key 与月度额度。保存后立即重载内存快照，
 * 下一次外呼即生效，不需要重启服务。</p>
 *
 * @author BlueWhale
 */
public interface MapProviderSettingsService {

    /**
     * 列出全部供应商的接入配置与本月用量
     *
     * @return 配置视图列表
     */
    List<MapProviderSettingVO> list();

    /**
     * 保存某供应商的接入配置
     *
     * @param provider   供应商名
     * @param request    保存请求
     * @param operatorId 操作人用户ID（可空）
     * @return 保存后的配置视图
     */
    MapProviderSettingVO save(String provider, MapProviderSettingSaveRequest request, Long operatorId);

    /**
     * 取供应商的生效配置（数据库启用行优先，其次环境变量）
     *
     * @param provider 供应商名
     * @return 生效配置；未知供应商返回 {@code null}
     */
    MapProperties.ProviderConfig effective(String provider);

    /**
     * 从数据库重载配置快照
     */
    void reload();
}

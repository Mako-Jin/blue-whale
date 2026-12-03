package com.bluewhale.map.service;

import com.bluewhale.map.dto.MapAccessSettingSaveRequest;
import com.bluewhale.map.vo.MapAccessSettingVO;

/**
 * 地图服务调用方 IP 白名单服务。
 *
 * <p>空白名单表示不限制；非空时只有命中的 IP/CIDR 才允许访问 {@code /map/**}。</p>
 *
 * @author BlueWhale
 */
public interface MapAccessSettingsService {

    /**
     * 读取当前白名单配置
     *
     * @return 白名单视图
     */
    MapAccessSettingVO get();

    /**
     * 保存白名单配置并立即生效
     *
     * @param request    保存请求
     * @param operatorId 操作人用户ID（可空）
     * @return 保存后的白名单视图
     */
    MapAccessSettingVO save(MapAccessSettingSaveRequest request, Long operatorId);

    /**
     * 判断来源 IP 是否放行
     *
     * @param clientIp 客户端 IP
     * @return 放行返回 {@code true}
     */
    boolean allowed(String clientIp);
}

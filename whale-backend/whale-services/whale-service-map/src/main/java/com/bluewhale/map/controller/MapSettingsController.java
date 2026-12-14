package com.bluewhale.map.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.common.web.UserContext;
import com.bluewhale.map.dto.MapAccessSettingSaveRequest;
import com.bluewhale.map.dto.MapProviderSettingSaveRequest;
import com.bluewhale.map.service.MapAccessSettingsService;
import com.bluewhale.map.service.MapProviderSettingsService;
import com.bluewhale.map.vo.MapAccessSettingVO;
import com.bluewhale.map.vo.MapProviderSettingVO;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 地图服务管理配置接口：供应商接入、月度配额与调用方 IP 白名单。
 *
 * <p>配置作用于平台级共享资源，保存后立即重载运行时快照。Key 只以脱敏形式返回，
 * 更新时留空表示不修改。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/map/v{version}", version = "1")
@RequiredArgsConstructor
public class MapSettingsController {

    /** 供应商配置服务 */
    private final MapProviderSettingsService providerSettingsService;

    /** 访问白名单服务 */
    private final MapAccessSettingsService accessSettingsService;

    /**
     * 查询全部供应商接入配置与本月用量
     *
     * @return 配置列表
     */
    @GetMapping("/provider/settings")
    @RequirePermission("sys:map:provider:view")
    public Result<List<MapProviderSettingVO>> providerSettings() {
        return Result.ok(providerSettingsService.list());
    }

    /**
     * 保存供应商接入配置
     *
     * @param provider 供应商名
     * @param request  保存请求
     * @param httpRequest 当前请求（取操作人）
     * @return 保存后的配置
     */
    @PutMapping("/provider/settings/{provider}")
    @RequirePermission("sys:map:provider:manage")
    public Result<MapProviderSettingVO> saveProviderSettings(@PathVariable String provider,
                                                             @Valid @RequestBody MapProviderSettingSaveRequest request,
                                                             HttpServletRequest httpRequest) {
        Long operatorId = UserContext.findUserId(httpRequest);
        return Result.ok(providerSettingsService.save(provider, request, operatorId));
    }

    /**
     * 查询调用方 IP 白名单
     *
     * @return 白名单配置
     */
    @GetMapping("/access/settings")
    @RequirePermission("sys:map:provider:view")
    public Result<MapAccessSettingVO> accessSettings() {
        return Result.ok(accessSettingsService.get());
    }

    /**
     * 保存调用方 IP 白名单
     *
     * @param request     保存请求
     * @param httpRequest 当前请求（取操作人）
     * @return 保存后的白名单配置
     */
    @PutMapping("/access/settings")
    @RequirePermission("sys:map:provider:manage")
    public Result<MapAccessSettingVO> saveAccessSettings(@Valid @RequestBody MapAccessSettingSaveRequest request,
                                                         HttpServletRequest httpRequest) {
        Long operatorId = UserContext.findUserId(httpRequest);
        return Result.ok(accessSettingsService.save(request, operatorId));
    }
}

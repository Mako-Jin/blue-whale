package com.bluewhale.auth.interfaces.api;

import com.bluewhale.auth.interfaces.dto.request.ResourceReportRequest;
import com.bluewhale.auth.interfaces.dto.response.ApiDocSettingResponse;
import com.bluewhale.auth.interfaces.dto.response.ResourceReportResponse;
import com.bluewhale.auth.interfaces.dto.response.ResourceSnapshotResponse;
import com.bluewhale.common.core.result.Result;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.List;

/**
 * 资源注册内网 API 契约：服务启动上报与运行期判权快照拉取，不对外暴露。
 *
 * <p>路径以 {@code /auth/v1/internal} 开头：网关 internal-deny 统一 403 外部访问，
 * 服务侧由 {@code InternalTokenFilter} 校验 {@code X-Internal-Token}。</p>
 *
 * @author BlueWhale
 */
@RequestMapping(path = "/auth/v{version}/internal/resource", version = "1")
public interface ResourceInternalApi {

    /**
     * 服务启动上报资源清单（幂等 upsert，只刷新最近可见，不删行、不改治理状态）
     *
     * @param request 上报请求
     * @return 上报结果
     */
    @PostMapping("/report")
    Result<ResourceReportResponse> report(@Valid @RequestBody ResourceReportRequest request);

    /**
     * 拉取某服务运行期判权资源快照（启用资源 + 绑定权限码）
     *
     * @param serviceName 服务名（spring.application.name）
     * @return 快照项列表
     */
    @GetMapping("/snapshot")
    Result<List<ResourceSnapshotResponse>> snapshot(@RequestParam String serviceName);

    /**
     * 查询接口文档两态设置（供各服务裁剪本服务 {@code /v3/api-docs} 时读取生效模式）
     *
     * @return 文档设置（配置模式 + 生效模式）
     */
    @GetMapping("/doc-setting")
    Result<ApiDocSettingResponse> docSetting();
}

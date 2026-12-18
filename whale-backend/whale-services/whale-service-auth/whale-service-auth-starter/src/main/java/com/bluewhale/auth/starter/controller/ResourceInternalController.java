package com.bluewhale.auth.starter.controller;

import com.bluewhale.auth.application.model.command.ResourceReportCommand;
import com.bluewhale.auth.application.model.vo.ApiDocSettingVO;
import com.bluewhale.auth.application.model.vo.ResourceReportVO;
import com.bluewhale.auth.application.model.vo.ResourceSnapshotVO;
import com.bluewhale.auth.application.service.ResourceAppService;
import com.bluewhale.auth.interfaces.api.ResourceInternalApi;
import com.bluewhale.auth.interfaces.dto.request.ResourceReportRequest;
import com.bluewhale.auth.interfaces.dto.response.ApiDocSettingResponse;
import com.bluewhale.auth.interfaces.dto.response.ResourceReportResponse;
import com.bluewhale.auth.interfaces.dto.response.ResourceSnapshotResponse;
import com.bluewhale.auth.starter.assemble.ResourceAssembler;
import com.bluewhale.common.core.result.Result;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.NonNull;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.List;

/**
 * 资源注册内网接口实现（Web 适配层）：服务启动上报与运行期判权快照拉取。
 *
 * <p>外部访问由网关 internal-deny 拦截，服务侧令牌由 {@code InternalTokenFilter} 校验。</p>
 *
 * @author BlueWhale
 */
@RestController
@RequiredArgsConstructor
public class ResourceInternalController implements ResourceInternalApi {

    private final ResourceAppService resourceAppService;

    private final ResourceAssembler resourceAssembler;

    /**
     * 服务启动上报资源清单
     *
     * @param request 上报请求
     * @return 上报结果
     */
    @Override
    public Result<ResourceReportResponse> report(@Valid @RequestBody ResourceReportRequest request) {
        List<ResourceReportCommand.ReportItem> items = getReportItems(request);
        ResourceReportCommand command = new ResourceReportCommand(
            request.getServiceName(),
            request.getInstanceId(),
            request.getAppVersion(),
            request.getChecksum(),
            items
        );
        ResourceReportVO vo = resourceAppService.report(command);
        ResourceReportResponse response = new ResourceReportResponse(vo.serviceName(), vo.reported(), vo.appVersion());
        return Result.ok(response);
    }

    /**
     * 转换上报资源项
     *
     * @param request 上报请求
     * @return 领域命令项列表
     */
    private static @NonNull List<ResourceReportCommand.ReportItem> getReportItems(ResourceReportRequest request) {
        List<ResourceReportCommand.ReportItem> items = new ArrayList<>();
        if (request.getResources() != null) {
            ResourceReportCommand.ReportItem reportItem;
            for (ResourceReportRequest.Item item : request.getResources()) {
                reportItem = new ResourceReportCommand.ReportItem(
                    item.getResourceKey(),
                    item.getResourceType(),
                    item.getParentKey(),
                    item.getHttpMethod(),
                    item.getPathPattern(),
                    item.getResourceName()
                );
                items.add(reportItem);
            }
        }
        return items;
    }

    /**
     * 拉取某服务运行期判权资源快照
     *
     * @param serviceName 服务名
     * @return 快照项列表
     */
    @Override
    public Result<List<ResourceSnapshotResponse>> snapshot(@RequestParam String serviceName) {
        List<ResourceSnapshotVO> vos = resourceAppService.snapshot(serviceName);
        return Result.ok(resourceAssembler.toSnapshotResponses(vos));
    }

    /**
     * 查询接口文档两态设置
     *
     * @return 文档设置（配置模式 + 生效模式）
     */
    @Override
    public Result<ApiDocSettingResponse> docSetting() {
        ApiDocSettingVO vo = resourceAppService.getDocSetting();
        return Result.ok(new ApiDocSettingResponse(vo.docMode(), vo.effectiveMode()));
    }
}

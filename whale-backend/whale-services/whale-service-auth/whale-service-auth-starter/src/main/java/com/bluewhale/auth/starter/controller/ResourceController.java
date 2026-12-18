package com.bluewhale.auth.starter.controller;

import com.bluewhale.auth.application.model.command.ChangeResourceAccessModeCommand;
import com.bluewhale.auth.application.model.command.ChangeResourceVisibilityCommand;
import com.bluewhale.auth.application.model.command.UpdateApiDocSettingCommand;
import com.bluewhale.auth.application.model.command.WhitelistResourceCommand;
import com.bluewhale.auth.application.model.query.ResourcePageQuery;
import com.bluewhale.auth.application.model.vo.ApiDocSettingVO;
import com.bluewhale.auth.application.model.vo.OpenApiDocVO;
import com.bluewhale.auth.application.model.vo.ResourceDiffVO;
import com.bluewhale.auth.application.model.vo.ResourceStatsVO;
import com.bluewhale.auth.application.model.vo.ResourceVO;
import com.bluewhale.auth.application.service.OpenApiDocAppService;
import com.bluewhale.auth.application.service.ResourceAppService;
import com.bluewhale.auth.interfaces.api.ResourceApi;
import com.bluewhale.auth.interfaces.dto.request.ChangeResourceAccessModeRequest;
import com.bluewhale.auth.interfaces.dto.request.ChangeResourceVisibilityRequest;
import com.bluewhale.auth.interfaces.dto.request.ReplaceResourcePermissionsRequest;
import com.bluewhale.auth.interfaces.dto.request.UpdateApiDocSettingRequest;
import com.bluewhale.auth.interfaces.dto.request.WhitelistResourceRequest;
import com.bluewhale.auth.interfaces.dto.response.ApiDocSettingResponse;
import com.bluewhale.auth.interfaces.dto.response.OpenApiDocResponse;
import com.bluewhale.auth.interfaces.dto.response.OpenApiServiceResponse;
import com.bluewhale.auth.interfaces.dto.response.ResourceDiffResponse;
import com.bluewhale.auth.interfaces.dto.response.ResourceResponse;
import com.bluewhale.auth.interfaces.dto.response.ResourceStatsResponse;
import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.auth.starter.assemble.ResourceAssembler;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.query.PageQuery;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 接口/数据资源管理接口实现（Web 适配层）：协议适配 + DTO 转换，业务编排在 application 层。
 *
 * @author BlueWhale
 */
@RestController
@RequiredArgsConstructor
public class ResourceController implements ResourceApi {

    private final ResourceAppService resourceAppService;

    private final OpenApiDocAppService openApiDocAppService;

    private final ResourceAssembler resourceAssembler;

    /**
     * 分页查询资源
     *
     * @param pageQuery 分页参数
     * @param serviceName 服务名精确过滤（可空）
     * @param resourceType 资源类型精确过滤（可空）
     * @param accessMode 治理状态精确过滤（可空）
     * @param visibility 可见级别精确过滤（可空）
     * @param keyword 关键字（可空）
     * @param docView 是否接口文档视图
     * @return 资源分页结果
     */
    @Override
    @RequirePermission("sys:auth:resource:list")
    public Result<PageResult<ResourceResponse>> page(
        PageQuery pageQuery,
        @RequestParam(required = false) String serviceName,
        @RequestParam(required = false) String resourceType,
        @RequestParam(required = false) String accessMode,
        @RequestParam(required = false) String visibility,
        @RequestParam(required = false) String keyword,
        @RequestParam(defaultValue = "false") boolean docView
    ) {
        ResourcePageQuery query = new ResourcePageQuery(
            pageQuery.getCurrent(),
            pageQuery.getSize(),
            serviceName,
            resourceType,
            accessMode,
            visibility,
            keyword,
            docView
        );
        PageResult<ResourceVO> page = resourceAppService.page(query);
        List<ResourceResponse> resourceResponseList = resourceAssembler.toResponses(page.getRecords());
        PageResult<ResourceResponse> result = PageResult.of(resourceResponseList, page.getTotal(), page.getCurrent(), page.getSize());
        return Result.ok(result);
    }

    /**
     * 查询资源治理统计
     *
     * @return 统计结果
     */
    @Override
    @RequirePermission("sys:auth:resource:list")
    public Result<ResourceStatsResponse> stats() {
        ResourceStatsVO vo = resourceAppService.stats();
        ResourceStatsResponse resourceStatsResponse = new ResourceStatsResponse(
            vo.total(), vo.neverReported(), vo.byAccessMode(), vo.byResourceType()
        );
        return Result.ok(resourceStatsResponse);
    }

    /**
     * 查询资源差异统计
     *
     * @return 差异统计结果
     */
    @Override
    @RequirePermission("sys:auth:resource:list")
    public Result<ResourceDiffResponse> diff() {
        ResourceDiffVO vo = resourceAppService.diff();
        ResourceDiffResponse resourceDiffResponse = new ResourceDiffResponse(vo.total(), vo.ungoverned(), vo.neverReported());
        return Result.ok(resourceDiffResponse);
    }

    /**
     * 查询接口文档两态设置
     *
     * @return 文档设置
     */
    @Override
    @RequirePermission("sys:auth:resource:list")
    public Result<ApiDocSettingResponse> getDocSetting() {
        ApiDocSettingVO vo = resourceAppService.getDocSetting();
        ApiDocSettingResponse apiDocSettingResponse = new ApiDocSettingResponse(vo.docMode(), vo.effectiveMode());
        return Result.ok(apiDocSettingResponse);
    }

    /**
     * 更新接口文档两态设置
     *
     * @param request 设置请求
     * @return 更新后的文档设置
     */
    @Override
    @RequirePermission("sys:auth:resource:sync")
    @AuditLog(operation = "更新接口文档设置", type = OperateType.UPDATE, targetType = "sys_api_doc_setting")
    public Result<ApiDocSettingResponse> updateDocSetting(@Valid @RequestBody UpdateApiDocSettingRequest request) {
        UpdateApiDocSettingCommand updateApiDocSettingCommand = new UpdateApiDocSettingCommand(request.getDocMode());
        ApiDocSettingVO vo = resourceAppService.updateDocSetting(updateApiDocSettingCommand);
        ApiDocSettingResponse apiDocSettingResponse = new ApiDocSettingResponse(vo.docMode(), vo.effectiveMode());
        return Result.ok(apiDocSettingResponse);
    }

    /**
     * 触发资源对账（返回差异统计）
     *
     * @return 差异统计结果
     */
    @Override
    @RequirePermission("sys:auth:resource:sync")
    public Result<ResourceDiffResponse> sync() {
        ResourceDiffVO vo = resourceAppService.diff();
        ResourceDiffResponse resourceDiffResponse = new ResourceDiffResponse(vo.total(), vo.ungoverned(), vo.neverReported());
        return Result.ok(resourceDiffResponse);
    }

    /**
     * 查询资源详情
     *
     * @param id 资源主键
     * @return 资源详情
     */
    @Override
    @RequirePermission("sys:auth:resource:list")
    public Result<ResourceResponse> detail(@PathVariable Long id) {
        ResourceVO resourceVO = resourceAppService.detail(id);
        return Result.ok(resourceAssembler.toResponse(resourceVO));
    }

    /**
     * 替换资源绑定的权限码集合
     *
     * @param id 资源主键
     * @param request 权限码请求
     * @return 更新后的资源
     */
    @Override
    @RequirePermission("sys:auth:resource:edit")
    @AuditLog(
        operation = "替换资源绑定权限",
        type = OperateType.UPDATE,
        targetType = "sys_resource",
        targetId = "#id"
    )
    public Result<ResourceResponse> replacePermissions(
        @PathVariable Long id,
        @Valid @RequestBody ReplaceResourcePermissionsRequest request
    ) {
        ResourceVO vo = resourceAppService.replacePermissions(id, request.getPermCodes());
        return Result.ok(resourceAssembler.toResponse(vo));
    }

    /**
     * 变更资源治理状态
     *
     * @param id 资源主键
     * @param request 治理状态请求
     * @return 更新后的资源
     */
    @Override
    @RequirePermission("sys:auth:resource:edit")
    @AuditLog(
        operation = "变更资源治理状态",
        type = OperateType.UPDATE,
        targetType = "sys_resource",
        targetId = "#id"
    )
    public Result<ResourceResponse> changeAccessMode(
        @PathVariable Long id,
        @Valid @RequestBody ChangeResourceAccessModeRequest request
    ) {
        ChangeResourceAccessModeCommand command = new ChangeResourceAccessModeCommand(request.getAccessMode());
        ResourceVO vo = resourceAppService.changeAccessMode(id, command);
        return Result.ok(resourceAssembler.toResponse(vo));
    }

    /**
     * 把资源加入网关白名单
     *
     * @param id 资源主键
     * @param request 白名单请求
     * @return 更新后的资源
     */
    @Override
    @RequirePermission("sys:auth:resource:whitelist")
    @AuditLog(
        operation = "接口资源加入白名单",
        type = OperateType.CREATE,
        targetType = "sys_gateway_whitelist",
        targetId = "#id"
    )
    public Result<ResourceResponse> whitelist(
        @PathVariable Long id,
        @Valid @RequestBody WhitelistResourceRequest request
    ) {
        WhitelistResourceCommand whitelistResourceCommand = new WhitelistResourceCommand(request.getRemark());
        ResourceVO vo = resourceAppService.whitelist(id, whitelistResourceCommand);
        return Result.ok(resourceAssembler.toResponse(vo));
    }

    /**
     * 变更资源对外可见级别
     *
     * @param id 资源主键
     * @param request 可见级别请求
     * @return 更新后的资源
     */
    @Override
    @RequirePermission("sys:auth:resource:edit")
    @AuditLog(
        operation = "变更资源可见级别",
        type = OperateType.UPDATE,
        targetType = "sys_resource",
        targetId = "#id"
    )
    public Result<ResourceResponse> changeVisibility(
        @PathVariable Long id,
        @Valid @RequestBody ChangeResourceVisibilityRequest request
    ) {
        ChangeResourceVisibilityCommand command = new ChangeResourceVisibilityCommand(request.getVisibility());
        ResourceVO vo = resourceAppService.changeVisibility(id, command);
        return Result.ok(resourceAssembler.toResponse(vo));
    }

    /**
     * 列出已登记 API 资源的服务
     *
     * @return 服务列表
     */
    @Override
    @RequirePermission("sys:auth:resource:list")
    public Result<List<OpenApiServiceResponse>> openApiServices() {
        List<OpenApiServiceResponse> responses = openApiDocAppService.listServices().stream()
                .map(vo -> new OpenApiServiceResponse(vo.serviceName(), vo.apiCount()))
                .toList();
        return Result.ok(responses);
    }

    /**
     * 查询指定服务聚合后的 OpenAPI 文档
     *
     * @param serviceName 服务名
     * @return 聚合文档
     */
    @Override
    @RequirePermission("sys:auth:resource:list")
    public Result<OpenApiDocResponse> openApiDoc(@PathVariable String serviceName) {
        OpenApiDocVO vo = openApiDocAppService.getDoc(serviceName);
        return Result.ok(new OpenApiDocResponse(vo.serviceName(), vo.effectiveMode(), vo.document()));
    }
}

package com.bluewhale.auth.interfaces.api;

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
import com.bluewhale.common.core.query.PageQuery;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.List;

/**
 * 接口/数据资源管理 API 契约（管理端）：资源总览、权限绑定、白名单关联、可见级别与接口文档两态设置。
 *
 * <p>权限码 {@code sys:auth:resource:list/edit/whitelist/sync}。</p>
 *
 * @author BlueWhale
 */
@RequestMapping(path = "/auth/v{version}/resource", version = "1")
public interface ResourceApi {

    /**
     * 分页查询资源（管理端；{@code docView=true} 时按接口文档两态模式过滤）
     *
     * @param pageQuery 分页参数
     * @param serviceName 服务名精确过滤（可空）
     * @param resourceType 资源类型精确过滤（可空）
     * @param accessMode 治理状态精确过滤（可空）
     * @param visibility 可见级别精确过滤（可空）
     * @param keyword 资源键/名称/路径模糊匹配关键字（可空）
     * @param docView 是否接口文档视图
     * @return 资源分页结果
     */
    @GetMapping("/page")
    Result<PageResult<ResourceResponse>> page(PageQuery pageQuery,
                                              @RequestParam(required = false) String serviceName,
                                              @RequestParam(required = false) String resourceType,
                                              @RequestParam(required = false) String accessMode,
                                              @RequestParam(required = false) String visibility,
                                              @RequestParam(required = false) String keyword,
                                              @RequestParam(defaultValue = "false") boolean docView);

    /**
     * 查询资源治理统计
     *
     * @return 统计结果
     */
    @GetMapping("/stats")
    Result<ResourceStatsResponse> stats();

    /**
     * 查询资源差异统计（总数 / 未治理 / 未上报）
     *
     * @return 差异统计结果
     */
    @GetMapping("/diff")
    Result<ResourceDiffResponse> diff();

    /**
     * 查询接口文档两态设置
     *
     * @return 文档设置
     */
    @GetMapping("/doc-setting")
    Result<ApiDocSettingResponse> getDocSetting();

    /**
     * 更新接口文档两态设置
     *
     * @param request 设置请求
     * @return 更新后的文档设置
     */
    @PutMapping("/doc-setting")
    Result<ApiDocSettingResponse> updateDocSetting(@Valid @RequestBody UpdateApiDocSettingRequest request);

    /**
     * 触发资源对账（返回差异统计）
     *
     * @return 差异统计结果
     */
    @PostMapping("/sync")
    Result<ResourceDiffResponse> sync();

    /**
     * 查询资源详情
     *
     * @param id 资源主键
     * @return 资源详情
     */
    @GetMapping("/{id}")
    Result<ResourceResponse> detail(@PathVariable Long id);

    /**
     * 替换资源绑定的权限码集合
     *
     * @param id 资源主键
     * @param request 权限码请求
     * @return 更新后的资源
     */
    @PutMapping("/{id}/permissions")
    Result<ResourceResponse> replacePermissions(@PathVariable Long id,
                                                @Valid @RequestBody ReplaceResourcePermissionsRequest request);

    /**
     * 变更资源治理状态（PERMISSION / INTERNAL / UNGOVERNED）
     *
     * @param id 资源主键
     * @param request 治理状态请求
     * @return 更新后的资源
     */
    @PutMapping("/{id}/access-mode")
    Result<ResourceResponse> changeAccessMode(@PathVariable Long id,
                                              @Valid @RequestBody ChangeResourceAccessModeRequest request);

    /**
     * 把资源加入网关白名单（并置治理状态为 WHITELIST）
     *
     * @param id 资源主键
     * @param request 白名单请求（含放行原因）
     * @return 更新后的资源
     */
    @PostMapping("/{id}/whitelist")
    Result<ResourceResponse> whitelist(@PathVariable Long id, @Valid @RequestBody WhitelistResourceRequest request);

    /**
     * 变更资源对外可见级别
     *
     * @param id 资源主键
     * @param request 可见级别请求
     * @return 更新后的资源
     */
    @PutMapping("/{id}/visibility")
    Result<ResourceResponse> changeVisibility(@PathVariable Long id,
                                              @Valid @RequestBody ChangeResourceVisibilityRequest request);

    /**
     * 列出已登记 API 资源的服务（接口文档聚合页服务下拉）
     *
     * @return 服务列表
     */
    @GetMapping("/openapi/services")
    Result<List<OpenApiServiceResponse>> openApiServices();

    /**
     * 查询指定服务聚合后的 OpenAPI 文档（按文档两态裁剪）
     *
     * @param serviceName 服务名
     * @return 聚合文档
     */
    @GetMapping("/openapi/{serviceName}")
    Result<OpenApiDocResponse> openApiDoc(@PathVariable String serviceName);
}

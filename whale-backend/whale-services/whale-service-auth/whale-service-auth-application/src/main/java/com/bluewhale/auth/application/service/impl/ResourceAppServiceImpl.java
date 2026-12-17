package com.bluewhale.auth.application.service.impl;

import com.bluewhale.auth.application.model.command.ChangeResourceAccessModeCommand;
import com.bluewhale.auth.application.model.command.ChangeResourceVisibilityCommand;
import com.bluewhale.auth.application.model.command.ResourceReportCommand;
import com.bluewhale.auth.application.model.command.UpdateApiDocSettingCommand;
import com.bluewhale.auth.application.model.command.WhitelistResourceCommand;
import com.bluewhale.auth.application.model.query.ResourcePageQuery;
import com.bluewhale.auth.application.model.vo.ApiDocSettingVO;
import com.bluewhale.auth.application.model.vo.ResourceDiffVO;
import com.bluewhale.auth.application.model.vo.ResourceReportVO;
import com.bluewhale.auth.application.model.vo.ResourceSnapshotVO;
import com.bluewhale.auth.application.model.vo.ResourceStatsVO;
import com.bluewhale.auth.application.model.vo.ResourceVO;
import com.bluewhale.auth.application.event.DomainEventPublisher;
import com.bluewhale.auth.application.service.ResourceAppService;
import com.bluewhale.auth.domain.event.AuthDomainEvent;
import com.bluewhale.auth.domain.event.ResourceDomainEvent;
import com.bluewhale.auth.domain.aggregate.GatewayWhitelistAggregate;
import com.bluewhale.auth.domain.aggregate.ResourceAggregate;
import com.bluewhale.auth.domain.repository.GatewayWhitelistRepository;
import com.bluewhale.auth.domain.repository.PermissionRepository;
import com.bluewhale.auth.domain.repository.ResourceRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.core.result.PageResult;
import lombok.RequiredArgsConstructor;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * 接口/数据资源注册与治理应用服务实现。
 *
 * <p>治理口径：资源登记后默认以 {@code visibility=INTERNAL} 呈现——内部联调/测试环境展示全量；
 * 正式环境按文档模式 {@code EXTERNAL_ONLY} 只展示管理员标记为对外可调用的资源。
 * 白名单条目复用既有 {@code sys_gateway_whitelist}，路径模板中的 {@code {var}} 转为 Ant 通配 {@code *}。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class ResourceAppServiceImpl implements ResourceAppService {

    /** 接口文档模式设置键 */
    private static final String DOC_MODE_KEY = "doc_mode";

    /** 生产环境标识：命中 prod profile 或显式开关时文档只出对外接口 */
    private static final String PROD_PROFILE = "prod";

    /** 单页最大条数 */
    private static final long MAX_PAGE_SIZE = 200L;

    private final ResourceRepository resourceRepository;
    private final PermissionRepository permissionRepository;
    private final GatewayWhitelistRepository gatewayWhitelistRepository;
    private final Environment environment;
    private final DomainEventPublisher domainEventPublisher;

    /**
     * 分页查询资源
     *
     * @param query 分页查询条件
     * @return 资源分页结果
     */
    @Override
    public PageResult<ResourceVO> page(ResourcePageQuery query) {
        long current = query.current() < 1 ? 1 : query.current();
        long size = query.size() < 1 ? 10 : Math.min(query.size(), MAX_PAGE_SIZE);
        String visibility = query.visibility();
        if (query.docView()) {
            String effective = resolveEffectiveDocMode(loadConfiguredDocMode());
            if (ResourceAggregate.DOC_MODE_EXTERNAL_ONLY.equals(effective)) {
                visibility = ResourceAggregate.VISIBILITY_EXTERNAL;
            }
        }
        ResourceRepository.ResourcePage page = resourceRepository.page(current, size, query.serviceName(),
                query.resourceType(), query.accessMode(), visibility, query.keyword());
        List<ResourceVO> records = page.records().stream().map(ResourceVO::from).toList();
        return PageResult.of(records, page.total(), current, size);
    }

    /**
     * 查询资源详情
     *
     * @param id 资源主键
     * @return 资源视图对象
     */
    @Override
    public ResourceVO detail(Long id) {
        return ResourceVO.from(requireResource(id));
    }

    /**
     * 替换资源绑定的权限码集合
     *
     * @param id 资源主键
     * @param permCodes 权限码集合
     * @return 更新后的资源视图对象
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public ResourceVO replacePermissions(Long id, List<String> permCodes) {
        ResourceAggregate resource = requireResource(id);
        List<String> normalized = new ArrayList<>();
        if (permCodes != null) {
            for (String code : permCodes) {
                if (StringUtils.hasText(code)) {
                    normalized.add(code.trim());
                }
            }
        }
        for (String code : normalized) {
            if (!permissionRepository.existsByPermCode(code, null)) {
                throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "auth.resource.permission-not-found",
                        "包含未在权限表登记的权限码");
            }
        }
        resource.bindPermissions(normalized);
        ResourceAggregate saved = resourceRepository.save(resource);
        publishChanged(saved.getId());
        return ResourceVO.from(saved);
    }

    /**
     * 变更资源治理状态
     *
     * @param id 资源主键
     * @param command 目标治理状态
     * @return 更新后的资源视图对象
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public ResourceVO changeAccessMode(Long id, ChangeResourceAccessModeCommand command) {
        ResourceAggregate resource = requireResource(id);
        String target = command.accessMode() == null ? "" : command.accessMode().trim()
                .toUpperCase(Locale.ROOT);
        if (ResourceAggregate.ACCESS_WHITELIST.equals(target)) {
            throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "auth.resource.use-whitelist-endpoint",
                    "置为白名单请使用加入白名单接口（需填写放行原因）");
        }
        resource.changeAccessMode(target);
        ResourceAggregate saved = resourceRepository.save(resource);
        publishChanged(saved.getId());
        return ResourceVO.from(saved);
    }

    /**
     * 把资源加入网关白名单并置治理状态为 WHITELIST
     *
     * @param id 资源主键
     * @param command 放行原因
     * @return 更新后的资源视图对象
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public ResourceVO whitelist(Long id, WhitelistResourceCommand command) {
        ResourceAggregate resource = requireResource(id);
        if (!StringUtils.hasText(command.remark())) {
            throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "auth.resource.whitelist-reason-required",
                    "加入白名单必须填写原因");
        }
        if (!ResourceAggregate.TYPE_API.equals(resource.getResourceType())
                || !StringUtils.hasText(resource.getPathPattern())
                || !StringUtils.hasText(resource.getHttpMethod())) {
            throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "auth.resource.not-api",
                    "仅 API 资源可加入网关白名单");
        }
        String antPattern = resource.getPathPattern().replaceAll("\\{[^/}]+}", "*");
        String method = resource.getHttpMethod();
        if (!gatewayWhitelistRepository.existsRule(antPattern, method, GatewayWhitelistAggregate.SCOPE_PLATFORM,
                GatewayWhitelistAggregate.TENANT_PLATFORM, null)) {
            gatewayWhitelistRepository.save(GatewayWhitelistAggregate.create(antPattern, method, 1, 0,
                    command.remark().trim()));
        }
        resource.changeAccessMode(ResourceAggregate.ACCESS_WHITELIST);
        ResourceAggregate saved = resourceRepository.save(resource);
        publishChanged(saved.getId());
        return ResourceVO.from(saved);
    }

    /**
     * 变更资源对外可见级别
     *
     * @param id 资源主键
     * @param command 目标可见级别
     * @return 更新后的资源视图对象
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public ResourceVO changeVisibility(Long id, ChangeResourceVisibilityCommand command) {
        ResourceAggregate resource = requireResource(id);
        resource.changeVisibility(command.visibility());
        ResourceAggregate saved = resourceRepository.save(resource);
        publishChanged(saved.getId());
        return ResourceVO.from(saved);
    }

    /**
     * 服务启动上报：按资源键幂等 upsert
     *
     * @param command 上报命令
     * @return 上报结果
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public ResourceReportVO report(ResourceReportCommand command) {
        if (command == null || !StringUtils.hasText(command.serviceName())) {
            throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "auth.resource.service-required", "所属服务不能为空");
        }
        List<ResourceReportCommand.ReportItem> items = command.resources() == null
                ? List.of() : command.resources();
        LocalDateTime now = LocalDateTime.now();
        List<ResourceAggregate> reported = new ArrayList<>();
        for (ResourceReportCommand.ReportItem item : items) {
            if (item == null) {
                continue;
            }
            ResourceAggregate resource = ResourceAggregate.create(item.resourceKey(), item.resourceType(),
                    item.parentKey(), command.serviceName(), item.httpMethod(), item.pathPattern(),
                    item.resourceName(), ResourceAggregate.SOURCE_REPORT, ResourceAggregate.ACCESS_UNGOVERNED,
                    ResourceAggregate.VISIBILITY_INTERNAL, List.of());
            resource.refreshFromReport(item.resourceName(), ResourceAggregate.SOURCE_REPORT, now,
                    command.appVersion());
            reported.add(resource);
        }
        int affected = reported.isEmpty() ? 0 : resourceRepository.upsertReport(reported, now);
        if (affected > 0) {
            publishChanged(null);
        }
        return new ResourceReportVO(command.serviceName().trim(), affected, command.appVersion());
    }

    /**
     * 查询某服务运行期判权资源快照
     *
     * @param serviceName 服务名
     * @return 快照项列表
     */
    @Override
    public List<ResourceSnapshotVO> snapshot(String serviceName) {
        if (!StringUtils.hasText(serviceName)) {
            return List.of();
        }
        return resourceRepository.findEnabledByService(serviceName.trim()).stream()
                .map(ResourceSnapshotVO::from)
                .toList();
    }

    /**
     * 查询接口文档两态设置
     *
     * @return 文档设置视图对象
     */
    @Override
    public ApiDocSettingVO getDocSetting() {
        String configured = loadConfiguredDocMode();
        return new ApiDocSettingVO(configured, resolveEffectiveDocMode(configured));
    }

    /**
     * 更新接口文档两态设置
     *
     * @param command 文档模式
     * @return 更新后的文档设置视图对象
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public ApiDocSettingVO updateDocSetting(UpdateApiDocSettingCommand command) {
        String normalized = ResourceAggregate.requireValidDocMode(command.docMode());
        resourceRepository.saveSetting(DOC_MODE_KEY, normalized);
        return getDocSetting();
    }

    /**
     * 查询资源治理统计
     *
     * @return 统计视图对象
     */
    @Override
    public ResourceStatsVO stats() {
        var byAccessMode = resourceRepository.countByAccessMode();
        var byType = resourceRepository.countByResourceType();
        long total = byAccessMode.values().stream().mapToLong(Long::longValue).sum();
        return new ResourceStatsVO(total, resourceRepository.countNeverReported(), byAccessMode, byType);
    }

    /**
     * 查询资源差异统计
     *
     * @return 差异统计视图对象
     */
    @Override
    public ResourceDiffVO diff() {
        var byAccessMode = resourceRepository.countByAccessMode();
        long total = byAccessMode.values().stream().mapToLong(Long::longValue).sum();
        long ungoverned = byAccessMode.getOrDefault(ResourceAggregate.ACCESS_UNGOVERNED, 0L);
        return new ResourceDiffVO(total, ungoverned, resourceRepository.countNeverReported());
    }

    /**
     * 读取配置的文档模式（未配置时回落 AUTO）
     *
     * @return 配置的文档模式
     */
    private String loadConfiguredDocMode() {
        String configured = resourceRepository.findSetting(DOC_MODE_KEY).orElse(ResourceAggregate.DOC_MODE_AUTO);
        try {
            return ResourceAggregate.requireValidDocMode(configured);
        } catch (RuntimeException e) {
            return ResourceAggregate.DOC_MODE_AUTO;
        }
    }

    /**
     * 解析生效文档模式：AUTO 时生产环境只出对外接口，其余环境出全量
     *
     * @param configured 配置的文档模式
     * @return 生效文档模式（EXTERNAL_ONLY / ALL）
     */
    private String resolveEffectiveDocMode(String configured) {
        if (ResourceAggregate.DOC_MODE_AUTO.equals(configured)) {
            return isProdEnvironment()
                    ? ResourceAggregate.DOC_MODE_EXTERNAL_ONLY : ResourceAggregate.DOC_MODE_ALL;
        }
        return configured;
    }

    /**
     * 判断当前部署是否为正式环境（prod profile 或显式开关）
     *
     * @return 正式环境返回 true
     */
    private boolean isProdEnvironment() {
        for (String profile : environment.getActiveProfiles()) {
            if (PROD_PROFILE.equalsIgnoreCase(profile)) {
                return true;
            }
        }
        Boolean externalOnly = environment.getProperty("whale.api-doc.external-only", Boolean.class);
        return Boolean.TRUE.equals(externalOnly);
    }

    /**
     * 发布资源变更领域事件（事务提交后由基础设施层刷新本实例快照并广播其他实例）
     *
     * @param resourceId 资源主键（批量上报等场景可为空）
     */
    private void publishChanged(Long resourceId) {
        domainEventPublisher.publish(new ResourceDomainEvent(resourceId, AuthDomainEvent.ChangeType.UPDATED));
    }

    /**
     * 加载资源，不存在抛 NOT_FOUND
     *
     * @param id 资源主键
     * @return 资源聚合
     */
    private ResourceAggregate requireResource(Long id) {
        return resourceRepository.findById(id)
                .orElseThrow(() -> new BizException(ErrorCode.NOT_FOUND.getCode(), "auth.resource.not-found", "资源不存在"));
    }
}

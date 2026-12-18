package com.bluewhale.auth.domain.aggregate;

import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.domain.exception.DomainException;
import com.bluewhale.common.domain.model.Entity;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * 接口/数据资源聚合根（对应 {@code sys_resource}）。
 *
 * <p>资源是「被保护对象」的清单与治理面：接口（API）、数据对象（DATA_OBJECT）、字段（FIELD）、
 * 菜单/按钮（MENU/BUTTON）。资源与权限点是多对多（{@code sys_resource_permission}，按 perm_code 逻辑关联），
 * 角色授权仍只走 {@code sys_permission}。</p>
 *
 * <p><b>不变量</b>：① {@code resourceKey} 非空且全局唯一（仓储保证）；② {@code resourceType} ∈
 * {API, DATA_OBJECT, FIELD, MENU, BUTTON}；③ {@code accessMode} ∈ {PERMISSION, WHITELIST, INTERNAL, UNGOVERNED}；
 * ④ {@code accessMode=PERMISSION} 时至少绑定 1 个权限码；⑤ {@code visibility} ∈ {INTERNAL, EXTERNAL}；
 * ⑥ API 资源必须有 {@code httpMethod}/{@code pathPattern}，非 API 资源二者为空。</p>
 *
 * <p>本类为纯领域对象，不依赖 Spring / MyBatis / Web 等框架类型。</p>
 *
 * @author BlueWhale
 */
public class ResourceAggregate implements Entity<Long> {

    /** 资源类型：HTTP 接口 */
    public static final String TYPE_API = "API";
    /** 资源类型：数据对象 */
    public static final String TYPE_DATA_OBJECT = "DATA_OBJECT";
    /** 资源类型：数据字段 */
    public static final String TYPE_FIELD = "FIELD";
    /** 资源类型：菜单 */
    public static final String TYPE_MENU = "MENU";
    /** 资源类型：按钮 */
    public static final String TYPE_BUTTON = "BUTTON";

    /** 治理状态：已绑定权限（受管控） */
    public static final String ACCESS_PERMISSION = "PERMISSION";
    /** 治理状态：仅需登录即可访问（对应空 @RequirePermission） */
    public static final String ACCESS_AUTHENTICATED = "AUTHENTICATED";
    /** 治理状态：已进白名单（免鉴权） */
    public static final String ACCESS_WHITELIST = "WHITELIST";
    /** 治理状态：仅内网令牌可访问 */
    public static final String ACCESS_INTERNAL = "INTERNAL";
    /** 治理状态：由数据策略（ABAC）治理（DATA_OBJECT / FIELD 资源） */
    public static final String ACCESS_ABAC = "ABAC";
    /** 治理状态：未治理（门禁失败 / 页面红标） */
    public static final String ACCESS_UNGOVERNED = "UNGOVERNED";

    /** 可见级别：仅内部联调可见 */
    public static final String VISIBILITY_INTERNAL = "INTERNAL";
    /** 可见级别：允许外部调用（正式环境文档可见） */
    public static final String VISIBILITY_EXTERNAL = "EXTERNAL";

    /** 文档模式：按部署环境自动判定（prod → EXTERNAL_ONLY，其余 → ALL） */
    public static final String DOC_MODE_AUTO = "AUTO";
    /** 文档模式：只展示对外可调用接口 */
    public static final String DOC_MODE_EXTERNAL_ONLY = "EXTERNAL_ONLY";
    /** 文档模式：展示全部接口（内部联调） */
    public static final String DOC_MODE_ALL = "ALL";

    /** 来源：构建期清单 */
    public static final String SOURCE_MANIFEST = "MANIFEST";
    /** 来源：资源注解 */
    public static final String SOURCE_ANNOTATION = "ANNOTATION";
    /** 来源：管理端手工维护 */
    public static final String SOURCE_MANUAL = "MANUAL";
    /** 来源：服务启动上报 */
    public static final String SOURCE_REPORT = "REPORT";

    /** 状态：启用 */
    public static final int STATUS_ENABLED = 1;
    /** 状态：停用 */
    public static final int STATUS_DISABLED = 0;

    private static final Set<String> TYPES = Set.of(TYPE_API, TYPE_DATA_OBJECT, TYPE_FIELD, TYPE_MENU, TYPE_BUTTON);
    private static final Set<String> ACCESS_MODES = Set.of(ACCESS_PERMISSION, ACCESS_AUTHENTICATED, ACCESS_WHITELIST,
            ACCESS_INTERNAL, ACCESS_ABAC, ACCESS_UNGOVERNED);
    private static final Set<String> VISIBILITIES = Set.of(VISIBILITY_INTERNAL, VISIBILITY_EXTERNAL);
    private static final Set<String> DOC_MODES = Set.of(DOC_MODE_AUTO, DOC_MODE_EXTERNAL_ONLY, DOC_MODE_ALL);

    private final Long id;
    private final String resourceKey;
    private final String resourceType;
    private final String parentKey;
    private final String serviceName;
    private final String httpMethod;
    private final String pathPattern;
    private String resourceName;
    private String source;
    private String accessMode;
    private String visibility;
    private int status;
    private LocalDateTime lastSeenAt;
    private String lastSeenVersion;
    private final LocalDateTime createTime;
    private LocalDateTime updateTime;
    private List<String> permCodes;

    /**
     * 私有构造器：集中校验不变量并归一化可空字段
     *
     * @param id 主键（新建时为 {@code null}）
     * @param resourceKey 资源键
     * @param resourceType 资源类型
     * @param parentKey 父资源键（可空）
     * @param serviceName 所属服务
     * @param httpMethod HTTP 方法（仅 API）
     * @param pathPattern 路径模板（仅 API）
     * @param resourceName 资源名称
     * @param source 来源
     * @param accessMode 治理状态
     * @param visibility 可见级别
     * @param status 状态（1 启用 / 0 停用）
     * @param lastSeenAt 最近上报时间（可空）
     * @param lastSeenVersion 最近上报版本（可空）
     * @param createTime 创建时间
     * @param updateTime 更新时间
     * @param permCodes 已绑定权限码集合
     */
    private ResourceAggregate(Long id, String resourceKey, String resourceType, String parentKey, String serviceName,
                              String httpMethod, String pathPattern, String resourceName, String source,
                              String accessMode, String visibility, int status, LocalDateTime lastSeenAt,
                              String lastSeenVersion, LocalDateTime createTime, LocalDateTime updateTime,
                              Collection<String> permCodes) {
        String normalizedType = requireType(resourceType);
        String normalizedMethod = normalizeNullableUpper(httpMethod);
        String normalizedPath = normalizeNullable(pathPattern);
        validateHttpShape(normalizedType, normalizedMethod, normalizedPath);
        String normalizedAccessMode = requireAccessMode(accessMode);
        String normalizedVisibility = requireVisibility(visibility);
        requireStatus(status);
        List<String> normalizedPermCodes = normalizeCodes(permCodes);
        if (ACCESS_PERMISSION.equals(normalizedAccessMode) && normalizedPermCodes.isEmpty()) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "治理状态为 PERMISSION 时至少绑定一个权限码");
        }
        this.id = id;
        this.resourceKey = requireText(resourceKey, "资源键不能为空");
        this.resourceType = normalizedType;
        this.parentKey = normalizeNullable(parentKey);
        this.serviceName = requireText(serviceName, "所属服务不能为空");
        this.httpMethod = normalizedMethod;
        this.pathPattern = normalizedPath;
        this.resourceName = requireText(resourceName, "资源名称不能为空");
        this.source = source == null || source.isBlank() ? SOURCE_MANIFEST : normalizeUpper(source);
        this.accessMode = normalizedAccessMode;
        this.visibility = normalizedVisibility;
        this.status = status;
        this.lastSeenAt = lastSeenAt;
        this.lastSeenVersion = lastSeenVersion;
        this.createTime = createTime;
        this.updateTime = updateTime;
        this.permCodes = normalizedPermCodes;
    }

    /**
     * 校验并归一化资源类型
     *
     * @param resourceType 原始资源类型
     * @return 归一化后的资源类型
     */
    private static String requireType(String resourceType) {
        String normalized = normalizeUpper(resourceType);
        if (normalized == null || !TYPES.contains(normalized)) {
            throw new DomainException(ErrorCode.PARAM_ERROR,
                    "资源类型非法，仅支持 API / DATA_OBJECT / FIELD / MENU / BUTTON");
        }
        return normalized;
    }

    /**
     * 校验非空文本并去除首尾空白
     *
     * @param value 原始文本
     * @param message 为空时的错误信息
     * @return 去除首尾空白后的文本
     */
    private static String requireText(String value, String message) {
        if (value == null || value.isBlank()) {
            throw new DomainException(ErrorCode.PARAM_ERROR, message);
        }
        return value.trim();
    }

    /**
     * 校验 API 与非 API 资源的 HTTP 字段形态
     *
     * @param resourceType 归一化后的资源类型
     * @param httpMethod 归一化后的 HTTP 方法
     * @param pathPattern 归一化后的路径模板
     */
    private static void validateHttpShape(String resourceType, String httpMethod, String pathPattern) {
        if (TYPE_API.equals(resourceType)) {
            if (httpMethod == null || pathPattern == null) {
                throw new DomainException(ErrorCode.PARAM_ERROR, "API 资源必须填写 httpMethod 与 pathPattern");
            }
            return;
        }
        if (httpMethod != null || pathPattern != null) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "非 API 资源不允许填写 httpMethod / pathPattern");
        }
    }

    /**
     * 校验并归一化治理状态
     *
     * @param accessMode 原始治理状态
     * @return 归一化后的治理状态
     */
    private static String requireAccessMode(String accessMode) {
        String normalized = normalizeUpper(accessMode == null || accessMode.isBlank()
                ? ACCESS_UNGOVERNED : accessMode);
        if (!ACCESS_MODES.contains(normalized)) {
            throw new DomainException(ErrorCode.PARAM_ERROR,
                    "治理状态非法，仅支持 PERMISSION / AUTHENTICATED / WHITELIST / INTERNAL / ABAC / UNGOVERNED");
        }
        return normalized;
    }

    /**
     * 校验并归一化可见级别
     *
     * @param visibility 原始可见级别
     * @return 归一化后的可见级别
     */
    private static String requireVisibility(String visibility) {
        String normalized = normalizeUpper(visibility == null || visibility.isBlank()
                ? VISIBILITY_INTERNAL : visibility);
        if (!VISIBILITIES.contains(normalized)) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "可见级别非法，仅支持 INTERNAL / EXTERNAL");
        }
        return normalized;
    }

    /**
     * 校验状态取值
     *
     * @param status 状态值
     */
    private static void requireStatus(int status) {
        if (status != STATUS_ENABLED && status != STATUS_DISABLED) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "状态值非法，仅支持 1（启用）/ 0（停用）");
        }
    }

    /**
     * 工厂方法：由构建期清单/管理端新建资源
     *
     * @param resourceKey 资源键
     * @param resourceType 资源类型
     * @param parentKey 父资源键（可空）
     * @param serviceName 所属服务
     * @param httpMethod HTTP 方法（仅 API）
     * @param pathPattern 路径模板（仅 API）
     * @param resourceName 资源名称
     * @param source 来源
     * @param accessMode 治理状态
     * @param visibility 可见级别
     * @param permCodes 绑定权限码集合（可空）
     * @return 新建的资源聚合
     */
    public static ResourceAggregate create(String resourceKey, String resourceType, String parentKey,
                                           String serviceName, String httpMethod, String pathPattern,
                                           String resourceName, String source, String accessMode, String visibility,
                                           Collection<String> permCodes) {
        LocalDateTime now = LocalDateTime.now();
        return new ResourceAggregate(null, resourceKey, resourceType, parentKey, serviceName, httpMethod,
                pathPattern, resourceName, source, accessMode, visibility, STATUS_ENABLED, null, null, now, now,
                permCodes);
    }

    /**
     * 重建方法：由持久化数据还原资源聚合
     *
     * @param id 主键
     * @param resourceKey 资源键
     * @param resourceType 资源类型
     * @param parentKey 父资源键
     * @param serviceName 所属服务
     * @param httpMethod HTTP 方法
     * @param pathPattern 路径模板
     * @param resourceName 资源名称
     * @param source 来源
     * @param accessMode 治理状态
     * @param visibility 可见级别
     * @param status 状态
     * @param lastSeenAt 最近上报时间
     * @param lastSeenVersion 最近上报版本
     * @param createTime 创建时间
     * @param updateTime 更新时间
     * @param permCodes 已绑定权限码集合
     * @return 还原的资源聚合
     */
    public static ResourceAggregate reconstitute(Long id, String resourceKey, String resourceType, String parentKey,
                                                 String serviceName, String httpMethod, String pathPattern,
                                                 String resourceName, String source, String accessMode,
                                                 String visibility, Integer status, LocalDateTime lastSeenAt,
                                                 String lastSeenVersion, LocalDateTime createTime,
                                                 LocalDateTime updateTime, Collection<String> permCodes) {
        return new ResourceAggregate(id, resourceKey, resourceType, parentKey, serviceName, httpMethod, pathPattern,
                resourceName, source, accessMode, visibility, status == null ? STATUS_DISABLED : status,
                lastSeenAt, lastSeenVersion, createTime, updateTime, permCodes);
    }

    /**
     * 用启动上报的元数据刷新资源（只更新名称/来源/最近可见，不改治理状态、可见级别与权限绑定）
     *
     * @param reportedName 上报的资源名称，空值保持原名称
     * @param reportedSource 上报来源，空值保持原来源
     * @param seenAt 本次上报时间
     * @param appVersion 上报应用版本（可空）
     */
    public void refreshFromReport(String reportedName, String reportedSource, LocalDateTime seenAt,
                                  String appVersion) {
        if (reportedName != null && !reportedName.isBlank()) {
            this.resourceName = reportedName.trim();
            this.source = reportedSource == null || reportedSource.isBlank()
                    ? SOURCE_REPORT : normalizeUpper(reportedSource);
        }
        this.lastSeenAt = seenAt;
        this.lastSeenVersion = appVersion;
        this.updateTime = LocalDateTime.now();
    }

    /**
     * 替换权限绑定：非空集合把治理状态置为 {@link #ACCESS_PERMISSION}；空集合仅在当前为
     * PERMISSION/UNGOVERNED 时回落为 {@link #ACCESS_UNGOVERNED}（不破坏白名单/内网状态）
     *
     * @param codes 新权限码集合（可空表示清空）
     */
    public void bindPermissions(Collection<String> codes) {
        this.permCodes = normalizeCodes(codes);
        if (!this.permCodes.isEmpty()) {
            this.accessMode = ACCESS_PERMISSION;
        } else if (ACCESS_PERMISSION.equals(this.accessMode)) {
            this.accessMode = ACCESS_UNGOVERNED;
        }
        this.updateTime = LocalDateTime.now();
    }

    /**
     * 变更治理状态（管理端操作）
     *
     * @param targetMode 目标治理状态
     */
    public void changeAccessMode(String targetMode) {
        String normalized = normalizeUpper(targetMode);
        if (!ACCESS_MODES.contains(normalized)) {
            throw new DomainException(ErrorCode.PARAM_ERROR,
                    "治理状态非法，仅支持 PERMISSION / AUTHENTICATED / WHITELIST / INTERNAL / ABAC / UNGOVERNED");
        }
        if (ACCESS_PERMISSION.equals(normalized) && this.permCodes.isEmpty()) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "治理状态为 PERMISSION 时至少绑定一个权限码");
        }
        this.accessMode = normalized;
        this.updateTime = LocalDateTime.now();
    }

    /**
     * 变更对外可见级别（INTERNAL 仅内部联调 / EXTERNAL 对外可调用）
     *
     * @param targetVisibility 目标可见级别
     */
    public void changeVisibility(String targetVisibility) {
        String normalized = normalizeUpper(targetVisibility);
        if (!VISIBILITIES.contains(normalized)) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "可见级别非法，仅支持 INTERNAL / EXTERNAL");
        }
        this.visibility = normalized;
        this.updateTime = LocalDateTime.now();
    }

    /**
     * 判断资源是否启用
     *
     * @return 启用返回 {@code true}
     */
    public boolean isEnabled() {
        return status == STATUS_ENABLED;
    }

    /**
     * 校验文档模式取值
     *
     * @param docMode 文档模式
     * @return 归一化后的文档模式
     */
    public static String requireValidDocMode(String docMode) {
        String normalized = normalizeUpper(docMode);
        if (!DOC_MODES.contains(normalized)) {
            throw new DomainException(ErrorCode.PARAM_ERROR,
                    "文档模式非法，仅支持 AUTO / EXTERNAL_ONLY / ALL");
        }
        return normalized;
    }

    /**
     * 归一化权限码集合：去空、去重、按字典序排序
     *
     * @param codes 原始集合
     * @return 不可变排序列表
     */
    private static List<String> normalizeCodes(Collection<String> codes) {
        if (codes == null || codes.isEmpty()) {
            return List.of();
        }
        Set<String> distinct = new LinkedHashSet<>();
        for (String code : codes) {
            if (code != null && !code.isBlank()) {
                distinct.add(code.trim());
            }
        }
        List<String> sorted = new ArrayList<>(distinct);
        Collections.sort(sorted);
        return List.copyOf(sorted);
    }

    /**
     * 归一化文本为大写（空值保持为空）
     *
     * @param value 原始文本
     * @return 大写文本或空
     */
    private static String normalizeUpper(String value) {
        return value == null ? null : value.trim().toUpperCase(Locale.ROOT);
    }

    /**
     * 归一化可空文本为大写（空白视为空）
     *
     * @param value 原始文本
     * @return 大写文本或空
     */
    private static String normalizeNullableUpper(String value) {
        String normalized = normalizeNullable(value);
        return normalized == null ? null : normalized.toUpperCase(Locale.ROOT);
    }

    /**
     * 归一化可空文本（空白视为空）
     *
     * @param value 原始文本
     * @return 去除首尾空白后的文本或空
     */
    private static String normalizeNullable(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    /**
     * 获取主键
     *
     * @return 主键
     */
    @Override
    public Long getId() {
        return id;
    }

    /**
     * 获取资源键
     *
     * @return 资源键
     */
    public String getResourceKey() {
        return resourceKey;
    }

    /**
     * 获取资源类型
     *
     * @return 资源类型
     */
    public String getResourceType() {
        return resourceType;
    }

    /**
     * 获取父资源键
     *
     * @return 父资源键（可空）
     */
    public String getParentKey() {
        return parentKey;
    }

    /**
     * 获取所属服务
     *
     * @return 服务名（spring.application.name）
     */
    public String getServiceName() {
        return serviceName;
    }

    /**
     * 获取 HTTP 方法
     *
     * @return HTTP 方法（仅 API）
     */
    public String getHttpMethod() {
        return httpMethod;
    }

    /**
     * 获取路径模板
     *
     * @return 路径模板（仅 API）
     */
    public String getPathPattern() {
        return pathPattern;
    }

    /**
     * 获取资源名称
     *
     * @return 资源名称
     */
    public String getResourceName() {
        return resourceName;
    }

    /**
     * 获取来源
     *
     * @return 来源（MANIFEST / ANNOTATION / MANUAL / REPORT）
     */
    public String getSource() {
        return source;
    }

    /**
     * 获取治理状态
     *
     * @return 治理状态
     */
    public String getAccessMode() {
        return accessMode;
    }

    /**
     * 获取可见级别
     *
     * @return 可见级别（INTERNAL / EXTERNAL）
     */
    public String getVisibility() {
        return visibility;
    }

    /**
     * 获取状态
     *
     * @return 状态（1 启用 / 0 停用）
     */
    public int getStatus() {
        return status;
    }

    /**
     * 获取最近上报时间
     *
     * @return 最近上报时间（可空）
     */
    public LocalDateTime getLastSeenAt() {
        return lastSeenAt;
    }

    /**
     * 获取最近上报版本
     *
     * @return 最近上报应用版本（可空）
     */
    public String getLastSeenVersion() {
        return lastSeenVersion;
    }

    /**
     * 获取创建时间
     *
     * @return 创建时间
     */
    public LocalDateTime getCreateTime() {
        return createTime;
    }

    /**
     * 获取更新时间
     *
     * @return 更新时间
     */
    public LocalDateTime getUpdateTime() {
        return updateTime;
    }

    /**
     * 获取已绑定权限码（不可变排序列表）
     *
     * @return 权限码列表
     */
    public List<String> getPermCodes() {
        return permCodes;
    }
}

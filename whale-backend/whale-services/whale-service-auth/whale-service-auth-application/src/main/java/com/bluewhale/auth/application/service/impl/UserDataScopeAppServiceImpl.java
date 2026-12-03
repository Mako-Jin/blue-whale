package com.bluewhale.auth.application.service.impl;

import com.bluewhale.auth.application.model.vo.UserDataScopeVO;
import com.bluewhale.auth.application.service.UserDataScopeAppService;
import com.bluewhale.auth.domain.aggregate.DeptAggregate;
import com.bluewhale.auth.domain.aggregate.UserAggregate;
import com.bluewhale.auth.domain.aggregate.UserPermissionAttributeAggregate;
import com.bluewhale.auth.domain.model.AuthRoleCodes;
import com.bluewhale.auth.domain.repository.DeptRepository;
import com.bluewhale.auth.domain.repository.RoleRepository;
import com.bluewhale.auth.domain.repository.UserPermissionRepository;
import com.bluewhale.auth.domain.repository.UserRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * 用户数据范围应用服务实现。
 *
 * <p>范围解析口径（写进契约，调用方按此预期）：</p>
 * <ol>
 *   <li>ABAC 属性 {@code dataScope} 优先——同一用户在不同权限点上可能配置不同范围，
 *       按「权限累加」原则取最宽的一条；</li>
 *   <li>没有属性时降级看角色：含 {@code super_admin} / {@code tenant_admin} 视为全量，
 *       其余为本人；</li>
 *   <li>业务角色细分（如「销售主管看下级」「车间主任看本车间」）不在此判定，
 *       由调用方按返回的 {@code roleCodes} 与 {@code deptIds} 自行组合。</li>
 * </ol>
 *
 * <p>部门子树展开与 {@code UserDirectoryAppServiceImpl#deptScope} 同源（BFS、成环收敛），
 * 两处都服务于内网调用，后续若出现第三处再抽公共工具。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class UserDataScopeAppServiceImpl implements UserDataScopeAppService {

    /** ABAC 属性键：数据范围 */
    private static final String ATTR_KEY_DATA_SCOPE = "dataScope";

    /** 数据范围枚举，按「从宽到窄」排列；索引越小越宽 */
    private static final List<String> SCOPE_PRIORITY = List.of("ALL", "DEPT_AND_CHILD", "DEPT", "SELF");

    /** 全量范围 */
    private static final String SCOPE_ALL = "ALL";

    /** 本人范围 */
    private static final String SCOPE_SELF = "SELF";

    /** 用户仓储 */
    private final UserRepository userRepository;

    /** 角色仓储（仅取启用的角色编码） */
    private final RoleRepository roleRepository;

    /** 部门仓储（用于展开下级部门） */
    private final DeptRepository deptRepository;

    /** 用户 ABAC 属性仓储 */
    private final UserPermissionRepository userPermissionRepository;

    @Override
    public UserDataScopeVO resolve(Long userId) {
        if (userId == null) {
            throw new BizException(ErrorCode.PARAM_ERROR, "用户 ID 不能为空");
        }
        UserAggregate user = userRepository.findById(userId)
                .orElseThrow(() -> new BizException(ErrorCode.NOT_FOUND, "用户不存在"));
        List<String> roleCodes = roleRepository.listRoleCodesByUserId(userId);
        List<UserPermissionAttributeAggregate> attributes = userPermissionRepository.listByUserId(userId);

        UserDataScopeVO vo = new UserDataScopeVO();
        vo.setUserId(user.getId());
        vo.setDeptId(user.getDeptId());
        vo.setDeptIds(expandDept(user.getDeptId()));
        vo.setRoleCodes(roleCodes == null ? List.of() : roleCodes);
        vo.setAttributes(attributes == null ? List.of()
                : attributes.stream().map(this::toAttribute).toList());
        vo.setScope(resolveScope(attributes, vo.getRoleCodes()));
        return vo;
    }

    /**
     * 解析默认数据范围：ABAC 属性优先，其次按管理角色降级。
     *
     * @param attributes 用户 ABAC 属性（可空）
     * @param roleCodes 用户角色编码
     * @return 数据范围枚举值
     */
    private String resolveScope(List<UserPermissionAttributeAggregate> attributes, List<String> roleCodes) {
        String widest = widestAttrScope(attributes);
        if (widest != null) {
            return widest;
        }
        return isTenantWideRole(roleCodes) ? SCOPE_ALL : SCOPE_SELF;
    }

    /**
     * 从 ABAC 属性里取最宽的数据范围。
     *
     * @param attributes 属性列表（可空）
     * @return 合法范围值；没有 {@code dataScope} 属性或值非法时返回 {@code null}
     */
    private String widestAttrScope(List<UserPermissionAttributeAggregate> attributes) {
        if (attributes == null || attributes.isEmpty()) {
            return null;
        }
        String widest = null;
        int widestRank = Integer.MAX_VALUE;
        for (UserPermissionAttributeAggregate attribute : attributes) {
            if (attribute == null || !ATTR_KEY_DATA_SCOPE.equalsIgnoreCase(
                    Objects.toString(attribute.getAttrKey(), ""))) {
                continue;
            }
            String value = Objects.toString(attribute.getAttrValue(), "").trim().toUpperCase();
            int rank = SCOPE_PRIORITY.indexOf(value);
            if (rank < 0) {
                // 非法值不放大权限：忽略而不是拒绝整个请求（历史脏数据不应让接口 500）
                continue;
            }
            if (rank < widestRank) {
                widestRank = rank;
                widest = value;
            }
        }
        return widest;
    }

    /**
     * 是否管理类角色（可看全租户）。
     *
     * @param roleCodes 角色编码
     * @return 含 super_admin 或 tenant_admin 时为 true
     */
    private boolean isTenantWideRole(List<String> roleCodes) {
        if (roleCodes == null || roleCodes.isEmpty()) {
            return false;
        }
        return roleCodes.contains(AuthRoleCodes.SUPER_ADMIN) || roleCodes.contains(AuthRoleCodes.TENANT_ADMIN);
    }

    /**
     * 展开部门子树：本部门 + 全部下级。
     *
     * @param deptId 用户所属部门（可空）
     * @return 部门 ID 列表；未归属部门时为空列表
     */
    private List<Long> expandDept(Long deptId) {
        if (deptId == null) {
            return List.of();
        }
        List<DeptAggregate> all = deptRepository.findAll();
        Map<Long, List<Long>> childrenByParent = new HashMap<>();
        boolean exists = false;
        for (DeptAggregate dept : all) {
            if (deptId.equals(dept.getId())) {
                exists = true;
            }
            childrenByParent.computeIfAbsent(dept.getParentId(), key -> new ArrayList<>())
                    .add(dept.getId());
        }
        if (!exists) {
            // 部门已删除或不在本租户：不给任何可见部门，调用方按「查不到」处理
            return List.of();
        }
        Set<Long> scope = new LinkedHashSet<>();
        scope.add(deptId);
        Deque<Long> queue = new ArrayDeque<>();
        queue.add(deptId);
        while (!queue.isEmpty()) {
            for (Long childId : childrenByParent.getOrDefault(queue.poll(), List.of())) {
                if (scope.add(childId)) {
                    queue.add(childId);
                }
            }
        }
        return List.copyOf(scope);
    }

    /**
     * ABAC 属性聚合 → 视图对象
     *
     * @param attribute 属性聚合
     * @return 属性项
     */
    private UserDataScopeVO.Attribute toAttribute(UserPermissionAttributeAggregate attribute) {
        UserDataScopeVO.Attribute item = new UserDataScopeVO.Attribute();
        item.setPermissionId(attribute.getPermissionId());
        item.setAttrKey(attribute.getAttrKey());
        item.setAttrValue(attribute.getAttrValue());
        return item;
    }
}

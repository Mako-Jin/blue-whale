package com.bluewhale.auth.application.service.impl;

import com.bluewhale.auth.application.event.DomainEventPublisher;
import com.bluewhale.auth.application.model.command.AssignUserRolesCommand;
import com.bluewhale.auth.application.model.command.ChangeUserStatusCommand;
import com.bluewhale.auth.application.model.command.CreateUserCommand;
import com.bluewhale.auth.application.model.command.UpdateUserCommand;
import com.bluewhale.auth.application.model.query.UserPageQuery;
import com.bluewhale.auth.application.model.vo.ResetPasswordVO;
import com.bluewhale.auth.application.model.vo.UserVO;
import com.bluewhale.auth.application.model.DefaultRoleGroupKeys;
import com.bluewhale.auth.application.port.RoleConstraintChecker;
import com.bluewhale.auth.application.service.DefaultRoleGroupResolver;
import com.bluewhale.auth.application.service.PasswordPolicyService;
import com.bluewhale.auth.application.service.TenantMembershipAppService;
import com.bluewhale.auth.application.service.UserAppService;
import com.bluewhale.auth.domain.event.AuthDomainEvent.ChangeType;
import com.bluewhale.auth.domain.event.UserDomainEvent;
import com.bluewhale.auth.domain.model.vo.EncryptedPassword;
import com.bluewhale.auth.domain.model.vo.Username;
import com.bluewhale.auth.domain.repository.RoleRepository;
import com.bluewhale.auth.domain.aggregate.UserAggregate;
import com.bluewhale.auth.domain.repository.UserRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.tenant.TenantContext;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * 用户管理应用服务：编排用户聚合与用户-角色关联的管理端用例（REQ-ARCH-001 / T-DDD-9）。
 *
 * <p>依赖方向遵循 DDD 四层约定：仅依赖领域层聚合/值对象/仓储端口、口令加密器与领域事件发布端口，
 * 不依赖 {@code entity}/{@code mapper}/{@code infrastructure}/{@code service}。返回视图对象或
 * {@link PageResult}，不向调用方泄漏领域对象与持久化对象。</p>
 *
 * <p>语义与旧 {@code SysUserServiceImpl} 逐条对齐：同样的校验顺序、异常文案与业务码；
 * 启停 / 删除 / 角色变更等写操作改发领域事件，由基础设施层监听器在事务提交后失效用户权限缓存；
 * 事务边界仅放在多写方法上。</p>
 *
 * @author BlueWhale
 */
@Service
public class UserAppServiceImpl implements UserAppService {

    /** 状态：启用 */
    private static final int STATUS_ENABLED = 1;
    /** 状态：停用 */
    private static final int STATUS_DISABLED = 0;

    /** User 聚合仓储 */
    private final UserRepository userRepository;

    /** Role 聚合仓储（仅用于校验待分配角色是否全部有效） */
    private final RoleRepository roleRepository;

    /** 口令策略服务（强度校验、历史复用校验、加密与历史记录，REQ-SEC-021/023） */
    private final PasswordPolicyService passwordPolicyService;

    /** 临时口令生成器（管理员重置口令时生成一次性随机口令，REQ-SEC-023） */
    private final TemporaryPasswordGenerator temporaryPasswordGenerator;

    /** 领域事件发布端口（缓存失效、令牌撤销等副作用由基础设施层监听） */
    private final DomainEventPublisher domainEventPublisher;

    /** 用户-租户关系服务（一人多租户：新建账号写首页关系） */
    private final TenantMembershipAppService tenantMembershipAppService;

    /** 角色约束校验端口（M3：互斥/基数约束，分配角色前校验） */
    private final RoleConstraintChecker roleConstraintChecker;

    /** 默认角色组解析器（管理员创建用户时按租户配置自动绑角色） */
    private final DefaultRoleGroupResolver defaultRoleGroupResolver;

    /**
     * 是否强制启用账号走双人复核（三员分立等保三级）。
     * <p>默认关闭以兼容既有管理端；交付三员分立后置 true，
     * 直接「启用」将被拒绝，只能走启用申请 + 另一管理员批准。</p>
     */
    @Value("${whale.auth.enable-approval.enforced:false}")
    private boolean enableApprovalEnforced;

    /**
     * 构造器注入
     *
     * @param userRepository 用户聚合仓储
     * @param roleRepository 角色聚合仓储
     * @param passwordPolicyService 口令策略服务
     * @param temporaryPasswordGenerator 临时口令生成器
     * @param domainEventPublisher 领域事件发布端口
     * @param tenantMembershipAppService 用户-租户关系服务
     * @param roleConstraintChecker 角色约束校验端口
     * @param defaultRoleGroupResolver 默认角色组解析器
     */
    public UserAppServiceImpl(UserRepository userRepository, RoleRepository roleRepository,
                          PasswordPolicyService passwordPolicyService,
                          TemporaryPasswordGenerator temporaryPasswordGenerator,
                          DomainEventPublisher domainEventPublisher,
                          TenantMembershipAppService tenantMembershipAppService,
                          RoleConstraintChecker roleConstraintChecker,
                          DefaultRoleGroupResolver defaultRoleGroupResolver) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordPolicyService = passwordPolicyService;
        this.temporaryPasswordGenerator = temporaryPasswordGenerator;
        this.domainEventPublisher = domainEventPublisher;
        this.tenantMembershipAppService = tenantMembershipAppService;
        this.roleConstraintChecker = roleConstraintChecker;
        this.defaultRoleGroupResolver = defaultRoleGroupResolver;
    }

    /**
     * 分页查询用户（关键字模糊匹配用户名/昵称/手机号，按创建时间降序）
     *
     * @param query 用户分页查询条件
     * @return 用户分页结果
     */
    public PageResult<UserVO> page(UserPageQuery query) {
        UserRepository.UserPage page = userRepository.page(query.current(), query.size(), query.keyword());
        List<UserVO> records = page.records().stream().map(UserVO::from).toList();
        return PageResult.of(records, page.total(), query.current(), query.size());
    }

    /**
     * 查询用户详情
     *
     * @param id 用户 ID
     * @return 用户视图对象
     */
    public UserVO getDetail(Long id) {
        return UserVO.from(requireUser(id));
    }

    /**
     * 创建用户：用户名值对象前置校验 → 唯一性校验 → 口令策略校验 → BCrypt 加密 → 保存
     *
     * <p>按策略默认值，管理员创建账号后目标用户首次登录即被强制改密（REQ-SEC-023）；
     * 初始口令密文同时写入口令历史，避免用户把初始口令改回去。</p>
     *
     * @param command 创建用户命令
     * @return 新建用户视图对象
     */
    @Transactional(rollbackFor = Exception.class)
    public UserVO create(CreateUserCommand command) {
        Long tenantId = TenantContext.requireId();
        // 值对象前置校验用户名不变量
        Username username = Username.of(command.username());
        if (userRepository.existsByUsername(tenantId, username.value())) {
            throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "auth.user.username-exists", "用户名已存在");
        }
        passwordPolicyService.validate(command.rawPassword(), username.value());
        EncryptedPassword password = EncryptedPassword.of(passwordPolicyService.encode(command.rawPassword()));
        UserAggregate user = UserAggregate.create(tenantId, username, password, command.nickname(), command.phone(),
                command.email(), command.avatar(), command.deptId(), command.status());
        if (passwordPolicyService.isForceChangeOnCreate()) {
            user.markMustChangePassword();
        }
        // 保存并回填数据库生成的主键与时间戳
        UserAggregate persisted = userRepository.save(user);
        // 一人多租户：新账号必须拥有首页租户关系，否则切换器与刷新校验都会判为无关系
        tenantMembershipAppService.ensureHomeMembership(persisted.getId(), tenantId);
        passwordPolicyService.recordHistory(tenantId, persisted.getId(), persisted.getPassword().value());
        // 管理员创建入口按租户配置自动绑定默认角色组（未配置/组停用则不绑定）
        List<Long> defaultRoleIds = defaultRoleGroupResolver.resolveRoleIds(tenantId,
                DefaultRoleGroupKeys.ADMIN_CREATE);
        if (!defaultRoleIds.isEmpty()) {
            roleConstraintChecker.checkAssignRoles(tenantId, persisted.getId(), defaultRoleIds);
            userRepository.replaceRoles(persisted.getId(), defaultRoleIds);
        }
        domainEventPublisher.publish(new UserDomainEvent(persisted.getId(), ChangeType.CREATED));
        return UserVO.from(persisted);
    }

    /**
     * 更新用户：口令非空时按策略重置，其余资料字段全量覆盖，状态非空时变更
     *
     * <p>管理员代改口令后按策略置强制首登改密标记（{@code whale.auth.password.force-change-on-create}），
     * 使目标用户需在下次登录后自行设置新口令；新密文写入口令历史并发布改密事件撤销存量令牌。</p>
     *
     * @param id 用户 ID
     * @param command 更新用户命令
     * @return 更新后的用户视图对象
     */
    @Transactional(rollbackFor = Exception.class)
    public UserVO update(Long id, UpdateUserCommand command) {
        UserAggregate user = requireUser(id);
        int previousStatus = user.getStatus();
        boolean passwordChanged = command.rawPassword() != null && !command.rawPassword().isBlank();
        if (passwordChanged) {
            passwordPolicyService.validate(command.rawPassword(), user.getUsername().value());
            passwordPolicyService.ensureNotReused(user.getTenantId(), id,
                    user.getPassword().value(), command.rawPassword());
            user.changePassword(EncryptedPassword.of(passwordPolicyService.encode(command.rawPassword())));
            if (passwordPolicyService.isForceChangeOnCreate()) {
                user.markMustChangePassword();
            } else {
                user.clearMustChangePassword();
            }
        }
        user.changeProfile(command.nickname(), command.phone(), command.email(), command.avatar(),
                command.deptId());
        boolean statusChanged = command.status() != null && command.status() != previousStatus;
        if (command.status() != null) {
            user.changeStatus(command.status());
        }
        userRepository.save(user);
        if (passwordChanged) {
            passwordPolicyService.recordHistory(user.getTenantId(), id, user.getPassword().value());
        }
        domainEventPublisher.publish(new UserDomainEvent(id,
                resolveAccessChangeType(passwordChanged, statusChanged, user.getStatus())));
        return UserVO.from(user);
    }

    /**
     * 解析用户更新后需发布的事件类型。
     *
     * <p>停用优先（需同时失效权限缓存与撤销存量令牌）；其次改密（撤销全部存量令牌）；
     * 再次启停（失效缓存）；仅资料变更时沿用 {@code UPDATED}，不触发缓存/令牌动作。</p>
     *
     * @param passwordChanged 本次是否修改口令
     * @param statusChanged 本次状态是否变化
     * @param currentStatus 变更后的状态
     * @return 事件变更类型
     */
    private ChangeType resolveAccessChangeType(boolean passwordChanged, boolean statusChanged,
                                               int currentStatus) {
        if (statusChanged && currentStatus == STATUS_DISABLED) {
            return ChangeType.USER_DISABLED;
        }
        if (passwordChanged) {
            return ChangeType.PASSWORD_CHANGED;
        }
        if (statusChanged) {
            return ChangeType.STATUS_CHANGED;
        }
        return ChangeType.UPDATED;
    }

    /**
     * 管理员重置口令：系统生成一次性随机临时口令（REQ-SEC-023）
     *
     * <p>临时口令仅在本次响应中返回，服务端只保存 BCrypt 密文；重置后置强制首登改密标记，
     * 目标用户下次登录必须先自行修改口令。事件发布后基础设施层会撤销该用户全部存量令牌。</p>
     *
     * @param id 用户 ID
     * @return 重置结果（含一次性临时口令）
     */
    @Transactional(rollbackFor = Exception.class)
    public ResetPasswordVO resetPassword(Long id) {
        UserAggregate user = requireUser(id);
        String temporaryPassword = temporaryPasswordGenerator.generate(passwordPolicyService.minLength());
        user.changePassword(EncryptedPassword.of(passwordPolicyService.encode(temporaryPassword)));
        user.markMustChangePassword();
        userRepository.save(user);
        passwordPolicyService.recordHistory(user.getTenantId(), id, user.getPassword().value());
        domainEventPublisher.publish(new UserDomainEvent(id, ChangeType.PASSWORD_CHANGED));
        return new ResetPasswordVO(id, user.getUsername().value(), temporaryPassword);
    }

    /**
     * 变更用户状态：校验目标状态合法后保存，并发布状态变更事件
     *
     * @param id 用户 ID
     * @param command 变更状态命令
     */
    @Transactional(rollbackFor = Exception.class)
    public void changeStatus(Long id, ChangeUserStatusCommand command) {
        UserAggregate user = requireUser(id);
        Integer status = command.status();
        if (status == null || (status != STATUS_ENABLED && status != STATUS_DISABLED)) {
            throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "auth.common.status-invalid",
                    "状态值非法，仅支持 1（启用）/ 0（停用）");
        }
        if (status == STATUS_ENABLED && enableApprovalEnforced) {
            throw new BizException(ErrorCode.FORBIDDEN.getCode(), "auth.user.enable-approval-required",
                    "启用账号需提交双人复核申请，由另一名管理员批准");
        }
        user.changeStatus(status);
        userRepository.save(user);
        // 停用发布专用事件：失效缓存并撤销全部存量令牌；启用仅失效缓存
        domainEventPublisher.publish(new UserDomainEvent(id,
                status == STATUS_DISABLED ? ChangeType.USER_DISABLED : ChangeType.STATUS_CHANGED));
    }

    /**
     * 双人复核批准后启用账号：跳过「需复核」闸门，仅由启用申请批准链路调用
     *
     * @param id 用户 ID
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public void enableAfterApproval(Long id) {
        UserAggregate user = requireUser(id);
        if (user.getStatus() == STATUS_ENABLED) {
            return;
        }
        user.changeStatus(STATUS_ENABLED);
        userRepository.save(user);
        domainEventPublisher.publish(new UserDomainEvent(id, ChangeType.STATUS_CHANGED));
    }

    /**
     * 删除用户：逻辑删除用户并清理用户-角色关联，随后发布删除事件
     *
     * @param id 用户 ID
     */
    @Transactional(rollbackFor = Exception.class)
    public void delete(Long id) {
        requireUser(id);
        userRepository.deleteById(id);
        // 用户删除后发布事件，由监听器失效其权限缓存
        domainEventPublisher.publish(new UserDomainEvent(id, ChangeType.DELETED));
    }

    /**
     * 全量覆盖用户角色：校验角色有效性后重建关联，并发布角色分配事件
     *
     * @param id 用户 ID
     * @param command 分配角色命令
     */
    @Transactional(rollbackFor = Exception.class)
    public void assignRoles(Long id, AssignUserRolesCommand command) {
        UserAggregate user = requireUser(id);
        List<Long> roleIds = command.roleIds() == null ? List.of() : command.roleIds();
        // 领域侧归一化（去重去空 + 数量上限），以归一化结果做有效性校验与落库
        List<Long> normalized = user.assignRoles(roleIds);
        if (!normalized.isEmpty() && roleRepository.countByIds(normalized) != normalized.size()) {
            throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "auth.user.role-ids-invalid", "存在无效的角色ID");
        }
        // M3：互斥/基数约束校验（整体替换口径，违约时抛带约束名的业务异常）
        roleConstraintChecker.checkAssignRoles(TenantContext.requireId(), id, normalized);
        userRepository.replaceRoles(id, normalized);
        // 用户角色变更后发布事件，由监听器在提交后失效其权限缓存
        domainEventPublisher.publish(new UserDomainEvent(id, ChangeType.ROLES_ASSIGNED));
    }

    /**
     * 查询用户已分配的角色 ID 列表
     *
     * @param id 用户 ID
     * @return 角色 ID 列表
     */
    public List<Long> listRoleIds(Long id) {
        return userRepository.listRoleIds(id);
    }

    /**
     * 加载用户聚合，不存在时抛出资源不存在异常
     *
     * @param id 用户 ID
     * @return 用户聚合根
     */
    private UserAggregate requireUser(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new BizException(ErrorCode.NOT_FOUND));
    }
}

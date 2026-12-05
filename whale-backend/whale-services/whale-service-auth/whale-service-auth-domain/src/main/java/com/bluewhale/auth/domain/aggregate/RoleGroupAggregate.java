package com.bluewhale.auth.domain.aggregate;

import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.domain.exception.DomainException;
import com.bluewhale.common.domain.model.Entity;

import java.time.LocalDateTime;

/**
 * 角色组聚合根（对应 {@code sys_role_group}）。
 *
 * <p>角色组用于把一组角色整体授予用户：创建用户时可按租户配置绑定「默认角色组」，
 * 角色组内成员通过 {@code sys_role.group_id} 归属。组本身不持有角色集合，
 * 成员维护由仓储端口负责。</p>
 *
 * <p><b>不变量</b>：① 角色组编码非空且长度合法；② 名称非空；③ 状态 ∈ {1 启用, 0 停用}。</p>
 *
 * @author BlueWhale
 */
public class RoleGroupAggregate implements Entity<Long> {

    /** 状态：启用 */
    public static final int STATUS_ENABLED = 1;
    /** 状态：停用 */
    public static final int STATUS_DISABLED = 0;
    /** 角色组编码最大长度 */
    public static final int MAX_CODE_LENGTH = 64;
    /** 角色组名称最大长度 */
    public static final int MAX_NAME_LENGTH = 128;

    private final Long id;
    private final Long tenantId;
    private final String groupCode;
    private String groupName;
    private String description;
    private int sortNo;
    private int status;
    private final LocalDateTime createTime;
    private LocalDateTime updateTime;

    /**
     * 私有构造器：集中校验聚合不变量
     *
     * @param id 角色组 ID（新建时为 null）
     * @param tenantId 所属租户 ID
     * @param groupCode 角色组编码
     * @param groupName 角色组名称
     * @param description 描述
     * @param sortNo 排序号
     * @param status 状态（1 启用 / 0 停用）
     * @param createTime 创建时间
     * @param updateTime 更新时间
     */
    private RoleGroupAggregate(Long id, Long tenantId, String groupCode, String groupName, String description,
                               int sortNo, int status, LocalDateTime createTime, LocalDateTime updateTime) {
        if (tenantId == null) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "角色组所属租户不能为空");
        }
        if (groupCode == null || groupCode.isBlank()) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "角色组编码不能为空");
        }
        if (groupCode.length() > MAX_CODE_LENGTH) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "角色组编码长度不能超过 " + MAX_CODE_LENGTH);
        }
        if (groupName == null || groupName.isBlank()) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "角色组名称不能为空");
        }
        if (groupName.length() > MAX_NAME_LENGTH) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "角色组名称长度不能超过 " + MAX_NAME_LENGTH);
        }
        if (status != STATUS_ENABLED && status != STATUS_DISABLED) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "状态值非法，仅支持 1（启用）/ 0（停用）");
        }
        this.id = id;
        this.tenantId = tenantId;
        this.groupCode = groupCode.trim();
        this.groupName = groupName.trim();
        this.description = description;
        this.sortNo = sortNo;
        this.status = status;
        this.createTime = createTime;
        this.updateTime = updateTime;
    }

    /**
     * 工厂方法：新建角色组
     *
     * @param tenantId 所属租户 ID
     * @param groupCode 角色组编码
     * @param groupName 角色组名称
     * @param description 描述
     * @param sortNo 排序号（空按 0）
     * @param status 状态（空按启用）
     * @return 新建的角色组聚合根
     */
    public static RoleGroupAggregate create(Long tenantId, String groupCode, String groupName, String description,
                                            Integer sortNo, Integer status) {
        LocalDateTime now = LocalDateTime.now();
        return new RoleGroupAggregate(null, tenantId, groupCode, groupName, description,
                sortNo == null ? 0 : sortNo, status == null ? STATUS_ENABLED : status, now, now);
    }

    /**
     * 重建工厂方法
     *
     * @param id 角色组 ID
     * @param tenantId 所属租户 ID
     * @param groupCode 角色组编码
     * @param groupName 角色组名称
     * @param description 描述
     * @param sortNo 排序号
     * @param status 状态
     * @param createTime 创建时间
     * @param updateTime 更新时间
     * @return 还原的角色组聚合根
     */
    public static RoleGroupAggregate reconstitute(Long id, Long tenantId, String groupCode, String groupName,
                                                  String description, Integer sortNo, Integer status,
                                                  LocalDateTime createTime, LocalDateTime updateTime) {
        return new RoleGroupAggregate(id, tenantId, groupCode, groupName, description,
                sortNo == null ? 0 : sortNo, status == null ? STATUS_ENABLED : status, createTime, updateTime);
    }

    /**
     * 行为：修改角色组名称
     *
     * @param groupName 新名称
     */
    public void rename(String groupName) {
        if (groupName == null || groupName.isBlank()) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "角色组名称不能为空");
        }
        if (groupName.length() > MAX_NAME_LENGTH) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "角色组名称长度不能超过 " + MAX_NAME_LENGTH);
        }
        this.groupName = groupName.trim();
        this.updateTime = LocalDateTime.now();
    }

    /**
     * 行为：修改描述
     *
     * @param description 新描述
     */
    public void changeDescription(String description) {
        this.description = description;
        this.updateTime = LocalDateTime.now();
    }

    /**
     * 行为：修改排序号
     *
     * @param sortNo 新排序号
     */
    public void changeSortNo(int sortNo) {
        this.sortNo = sortNo;
        this.updateTime = LocalDateTime.now();
    }

    /**
     * 行为：变更状态
     *
     * @param status 新状态（1 启用 / 0 停用）
     */
    public void changeStatus(int status) {
        if (status != STATUS_ENABLED && status != STATUS_DISABLED) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "状态值非法，仅支持 1（启用）/ 0（停用）");
        }
        this.status = status;
        this.updateTime = LocalDateTime.now();
    }

    /**
     * 判断角色组是否启用
     *
     * @return 启用返回 true
     */
    public boolean isEnabled() {
        return status == STATUS_ENABLED;
    }

    @Override
    public Long getId() {
        return id;
    }

    /**
     * 获取所属租户 ID
     *
     * @return 租户 ID
     */
    public Long getTenantId() {
        return tenantId;
    }

    /**
     * 获取角色组编码
     *
     * @return 角色组编码
     */
    public String getGroupCode() {
        return groupCode;
    }

    /**
     * 获取角色组名称
     *
     * @return 角色组名称
     */
    public String getGroupName() {
        return groupName;
    }

    /**
     * 获取描述
     *
     * @return 描述
     */
    public String getDescription() {
        return description;
    }

    /**
     * 获取排序号
     *
     * @return 排序号
     */
    public int getSortNo() {
        return sortNo;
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
}

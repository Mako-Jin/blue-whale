# 角色组与默认角色（注册 / 管理员添加）

> 日期：2026-12-05
> 范围：whale-service-auth、whale-admin

## 一、需求项

1. 项目需要"角色组"实体：一组角色可整体授予用户。
2. 自助注册与管理员添加用户都支持自动绑定默认角色。
3. 两个入口的默认角色组由租户管理员配置：可以指向同一个角色组，也可以分别指向不同角色组。
4. 未配置默认角色组时，创建用户不绑定任何角色（保持最小权限）。
5. 默认角色组只允许包含本租户启用角色，禁止包含三员角色（三员互斥）。

## 二、现状

- 无角色组概念；`sys_role` 只有角色树（parent_id/role_level/继承策略）与分类 category。
- 无默认角色配置；管理员创建与自助注册都不分配角色。

## 三、方案

### 3.1 数据模型

- 新增 `sys_role_group`：`id/tenant_id/group_code/group_name/description/sort_no/status/deleted/create_time/update_time`，唯一键 `(tenant_id, group_code)`。
- `sys_role` 增加 `group_id`（0 = 未分组），角色归属一个角色组。
- 默认角色组配置存 `sys_tenant_config`：
  - `auth.register.default-role-group-id`（自助注册）
  - `auth.user.default-role-group-id`（管理员添加）
  - 值为角色组 ID；空、0、组停用、组不存在均视为不绑定。

### 3.2 接口

| 方法 | 路径 | 权限 | 说明 |
| --- | --- | --- | --- |
| GET | `/role/v1/groups` | `sys:role:list` | 角色组列表（含角色数） |
| POST | `/role/v1/groups` | `sys:role:add` | 新建角色组 |
| PUT | `/role/v1/groups/{id}` | `sys:role:edit` | 编辑/启停 |
| DELETE | `/role/v1/groups/{id}` | `sys:role:delete` | 删除（组内有角色或被默认配置引用时拒绝） |
| GET | `/role/v1/groups/{id}/roles` | `sys:role:list` | 组内角色 ID |
| POST | `/role/v1/groups/{id}/roles` | `sys:role:assign` | 全量设置组内角色 |

### 3.3 创建用户绑定

- 新增 `DefaultRoleGroupResolver`：读配置键 → 组启用 → 组内启用角色 → 过滤三员。
- `UserAppServiceImpl.create` 与 `RegistrationAppServiceImpl.register` 在用户落库后：
  - 解析默认角色；
  - `RoleConstraintChecker.checkAssignRoles` 校验互斥/基数；
  - `UserRepository.replaceRoles` 落库。
- 不影响现有手动授权接口；管理员后续仍可调整。

### 3.4 前端

- 角色管理页新增「角色组」管理入口（Drawer）：组列表、新建/编辑、成员多选。
- 租户配置页新增「默认角色组」卡片：自助注册、管理员添加两个下拉，可指向同一组或不同组。
- 复用现有角色管理权限，不新增菜单与权限种子。

## 四、完成项

- [x] 迁移 V54（角色组表 + sys_role.group_id）
- [x] 领域层角色组聚合与仓储端口
- [x] 基础设施仓储实现
- [x] 应用服务、默认组解析器、创建用户绑定
- [x] 接口层 API/DTO/Controller 与 i18n
- [x] 后端单测（`RoleGroupAppServiceImplTest` 6 项 + `RegistrationAppServiceImplTest`）
- [x] admin 角色组管理 + 租户默认组配置
- [x] 默认角色组支持多组（2026-12-05）：配置值改为逗号分隔 ID 列表，单值保持向后兼容；解析端合并去重、跳过停用/不存在组；删除保护按多组引用判定；admin 两个入口改为多选
- [x] 验证：后端单测通过；admin lint / tsc+build / vitest 75 项通过

## 五、待做项

- ~~角色组变更的审计事件（当前仅审计管理端接口调用）~~ → **已完成（2026-12-05）**：新增 `RoleGroupDomainEvent`，创建/更新/删除/分配角色成功路径发布，复用 `AuthDomainEventAuditListener` 事件流。

## 六、已修正问题项

- 权限码曾误用不存在的 `sys:role:manage`，改为既有 `sys:role:add/edit/delete/assign`。
- `sys_role.group_id` 需参与全量覆盖更新，已在 `SysRolePo` 增加 `groupId` 字段（角色自身保存路径不覆写该列）。
- 单测角色编码需符合 `RoleCode` 规则（小写字母开头），`ROLE_MEMBER` 改为 `role_member`。

# 3D 独立登录与租户自助注册

> 日期：2026-12-05
> 范围：whale-service-auth、whale-service-gateway、whale-admin、whale-world

## 一、需求项

1. 3D 蓝鲸城（whale-world）与 2D 后台是并行入口，独立访问时必须有独立登录页，不能依赖 2D 基座注入 token。
2. 租户配置提供「允许自由注册 / 不允许」开关：
   - 允许：登录页展示注册入口，用户可自助创建账号；
   - 不允许：不展示注册入口，账号由管理员在用户管理中创建。
3. 2D 场景需使用同一租户开关，不再是「只有管理员添加用户」的单一硬编码口径。
4. 注册接口必须免 JWT（登录前调用），并受租户启用/未过期状态约束。
5. 自助注册用户默认最小权限，不自动授予角色，由管理员后续授权。

## 二、现状结论

- whale-world 只从 qiankun props 读取 token，独立运行时降级为本地模拟，无登录页。
- 2D admin/ops 有登录页，但没有注册页、注册 API。
- 后端只有三方登录的 `auth.social.self_register_enabled`（且键含下划线，不符合配置键规范，无法经管理端写入），不存在用户名密码注册接口。
- `sys_tenant` 无注册开关字段；`sys_tenant_config` 是通用 JSON KV，可作为租户级开关载体。

## 三、方案

### 3.1 开关载体

- 新增配置键：`auth.register.self-service-enabled`，存放于 `sys_tenant_config`，值固定为 JSON 布尔 `true` / `false`。
- 未配置视为关闭（安全默认）。
- 复用现有租户配置权限码：`sys:tenant:config:list` / `sys:tenant:config:edit`，不新增权限点。

### 3.2 后端接口

| 方法 | 路径 | 鉴权 | 说明 |
| --- | --- | --- | --- |
| GET | `/auth/v1/register/policy?tenantCode=` | 免 JWT | 返回租户名称与是否允许自助注册 |
| POST | `/auth/v1/register` | 免 JWT | 注册账号 |

注册流程：解析启用且未过期租户 → 校验开关 → 用户名唯一 → 口令策略 → 创建启用用户 → 写首页租户关系 → 口令历史 → 领域事件。
注册入口显式设置并恢复 `TenantContext`，避免免认证链路缺少租户上下文。

### 3.3 网关

- 本地兜底白名单新增 `/auth/v1/register`、`/auth/v1/register/policy`。
- auth 迁移脚本 `V53__tenant_self_register.sql` 幂等补入远程白名单（`sys_gateway_whitelist`）。

### 3.4 2D 前端

- 新增 `/register` 注册页（`GuestOnly`），登录页按 policy 展示「注册账号」入口。
- 租户配置页增加「账号注册策略」开关卡片，读写上述配置键。

### 3.5 3D 前端

- 独立运行时（非 qiankun）先静默续期，未登录则渲染独立登录/注册页；登录成功后再创建 3D 世界。
- 登录态使用 `@bluewhale/whale-auth` 的 `createAuthStorage`（内存 accessToken + 用户缓存），刷新走 HttpOnly Cookie。
- qiankun 内嵌时行为不变，仍由基座注入 `getToken/getPermissions`。

## 四、完成项

- [x] 后端注册应用服务、API、Controller、DTO
- [x] 租户注册开关读取与网关白名单（本地兜底 + V53 幂等迁移）
- [x] 后端单测（RegistrationAppServiceImplTest）
- [x] 2D 注册页与登录入口（admin `/register` + 登录页按开关展示）
- [x] 2D 租户配置开关（租户配置页「账号注册策略」）
- [x] 3D 独立登录/注册页与鉴权引导（StandaloneRoot + worldAuth）
- [x] 租户级注册验证码（2026-12-05）：配置键 `auth.register.captcha-enabled`，算术题目 + Redis 一次性消费（TTL 300s，fail-closed）；`GET /auth/v1/register/captcha` 免 JWT 并补网关白名单 V55；admin 与 3D 独立注册页均按策略展示验证码
- [x] 验证（后端编译/单测、admin lint+build、whale-world lint+test+tsc）
- [x] 提交并推送（2026-12-05）
- [x] 生产反代 `/world/` 收口（2026-12-05）：`deploy/ci/images.json` 补 `whale-world` 镜像（base `/world`，root 命名空间）、`infrastructure/docker/nginx/conf.d/micro-frontend.conf` 补 `world` 前缀转发到 `whale-fe-world:80`、部署契约检查同步更新并通过

## 五、待做项

- ~~自助注册用户的默认角色策略~~ → 已由「角色组」能力补齐（`2026-12-05-role-group-default-roles.md`）。
- ~~注册验证码~~ → 已完成（2026-12-05，租户级开关 + 算术题 + Redis 一次性校验）。
- 邮箱验证（当前仅用户名+口令；邮箱凭据受 B7 约束）。
- ops 运维端不开放自助注册（运营账号仍由管理员创建），如需开放复用同一接口。

## 六、已修正问题项

- 3D 入口 `main.tsx` 内定义组件触发 `react-refresh/only-export-components`：拆分出 `StandaloneRoot.tsx`。
- whale-world 开发代理缺少 `^/auth`，独立登录请求会落到 SPA 回退页：补入 `vite.config.ts`。
- 迁移脚本在同表 `INSERT ... SELECT` 中计算主键可能触发目标表引用限制：改为 `SET` 变量后再插入。
- PowerShell 5 解析 `-Dsurefire.failIfNoSpecifiedTests=false` 时截断参数：改用引号包裹。
- 单测用非 BCrypt 字符串构造 `EncryptedPassword` 触发领域校验异常并污染后续 stub：改用合法 BCrypt 占位密文。

## 七、2D / 3D 完全独立双入口（追加）

### 需求

- 2D（whale-platform）与 3D（whale-world）拆成两个独立应用；
- 两边都要有切换入口；
- 3D 使用同域子路径 `/world/`。

### 改动

- 2D 移除 `whale-world` 的 qiankun 注册与 `/world/*` 路由。
- 菜单 `/world` 与顶栏「蓝鲸城 3D」按钮改为整页跳转到 `worldEntryUrl()`。
- 3D 移除 qiankun 生命周期、vite 插件与 `vite-plugin-qiankun` 依赖，入口直接挂载 StandaloneRoot。
- 3D 顶部 HUD 增加「返回工作台」，登录页增加「返回工作台」链接，均整页跳回 `platformEntryUrl()`。
- 3D 传送门「进入」改为整页跳转到 2D 子应用（原 pushState 在独立应用下不会加载 2D）。

### 切换地址

| 场景 | 2D → 3D | 3D → 2D |
| --- | --- | --- |
| 生产（同域） | `/world/` | `/` |
| 开发 | `//localhost:8124/` | `//localhost:8000/` |
| 覆盖 | `VITE_SUBAPP_ENTRY_WORLD` | `VITE_PLATFORM_URL` |

### 登录态

- 同域下共享 HttpOnly 刷新 Cookie，跨应用整页跳转后各自静默续期；
- 3D 已具备独立登录/注册页；2D 启动已有 `bootstrapAuth`。

### 待做

- ~~生产反代 `/world/`~~ → 已收口（2026-12-05）：`deploy/ci/images.json` + 生产 Nginx 前缀 + 部署契约检查。
- 部署时需实际起 `whale-fe-world` 容器（与其他前端子应用同一约定）。

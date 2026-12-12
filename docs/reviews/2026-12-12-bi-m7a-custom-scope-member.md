# BI M7a 自定义行级范围（CUSTOM）交付记录

> 日期：2026-12-12
> 范围：数据集范围类型开放 `CUSTOM`，按「用户 / 部门 → 范围列取值」映射收窄查询。
> 结论：**已交付**；映射缺失、身份不可用、auth 不可用一律失败关闭（恒假或拒绝），不放行全量。

## 一、问题

M6a 已交付 `SELF` / `DEPT` 两种行级范围，但方案里的 `CUSTOM` 仍按「映射表未开放」失败关闭拒绝保存。
实际业务里常见的是「按客户 / 区域 / 项目」授权：数据集范围列取值与组织架构没有稳定映射关系，
`DEPT` 无法表达；若退回 `TENANT`，等于把跨部门数据全放开。

## 二、契约

| 项 | 规则 |
| --- | --- |
| 数据集保存 | `scopeType=CUSTOM` 必须声明合法且命中字段发现的 `scopeColumn`（与 SELF/DEPT 同口径） |
| 映射粒度 | `subject_type ∈ {USER, DEPT}` × `subject_id` × `scope_value`，数据集内唯一 |
| 主体归一化 | 大小写与前后空格归一；`user` / ` USER ` 与 `USER` 是同一主体类型 |
| 范围值 | 1–128 字符，trim 后保存；纯数字绑定为 Long，其他按字符串绑定（兼容 MySQL / PostgreSQL / Kingbase） |
| 取数可见值 | `ALL` 用户不过滤；其余取「用户映射 ∪ 可见部门映射」；一条都没命中 → `1 = 0` 恒假 |
| 失败关闭 | 缺身份 / auth 不可用 / 缺范围列 / 无映射，分别拒绝或恒假，绝不返回「不过滤」 |
| 错误码 | `43111` 映射不存在、`43112` 重复、`43113` 配置非法、`43114` 数据集不是 CUSTOM |
| 权限 | 复用 `sys:bi:dataset:list` / `sys:bi:dataset:manage`，不新增权限点 |
| 生命周期 | 删除数据集时物理级联删除映射；映射是纯配置，不保留逻辑删除残留 |

## 三、实现

- 数据库：`V5__scope_member.sql` 新增 `bi_scope_member`（唯一键不含 `deleted`，删除走物理删除）。
- 领域：`BiScopeRules` 开放 `CUSTOM` 并纳入行级范围校验；`BiScopeMember` / 仓储 / PO / Mapper。
- 应用：`BiScopeMemberServiceImpl` 负责配置校验、归一化、去重与数据集门槛；
  `BiScopeSupport` 新增 `customFilter`，按 auth 用户范围取映射并集，无命中返回 DENY。
- 接口：`BiScopeMemberController` 提供 `GET/POST/PUT/DELETE /bi/v1/scope-member`；
  `BiDatasetServiceImpl#remove` 级联清理。
- 前端：`DatasetPage` 数据集列表新增「范围映射」入口，弹窗内维护映射（非 CUSTOM 数据集给出提示而不发请求）；
  `api/bi.ts` 新增四个接口，文案与接口层单测同步补齐。

## 四、验证

### 4.1 自动化

| 项 | 结果 |
| --- | --- |
| `mvn -pl :whale-bi -am package` | 150 个用例 / 24 个测试类，0 失败 0 错误；Checkstyle 全绿 |
| 新增单测 | 范围解析失败关闭、数值/字符串绑定、CUSTOM 列校验；映射 CRUD / 去重 / 归一化 / 数据集门槛；命令 Bean Validation 放行大小写与空格 |
| 前端 `pnpm --filter whale-bi lint/test/build` | 全部通过（70 个用例，新增 4 个接口层断言） |
| `check-api-path-drift.py` / `check-frontend-perm-mapping.py` / `check-long-id-typing.py` | PASS |
| `check-exception-lists.py` / `check-seed-coverage.py` / `check-yaml-duplicate-keys.py` | PASS |

### 4.2 真实链路（本地 MySQL 8.0 + auth 数据范围桩）

`bi-m7a-scope-member-smoke.ps1` 共 **20 项断言全部 PASS**：

- 建 CUSTOM 数据集（范围列 `region`）；非 CUSTOM 数据集配映射被拒（43114）；
- USER 1 / DEPT 11 / USER 2 三条映射建成，归一化后的重复配置被拒（43112）；
- DEPT 用户查到 USER + DEPT 映射并集（华东、华南）；SELF 用户只查到本人映射（华南）；
  ALL 用户不过滤（全量）；
- 更新映射后下一条查询立即生效；删掉映射后该用户查到 0 行（恒假而非全量）；
- 删除数据集后其映射随同清理，按已删数据集查询被拒（43008）。

## 五、联调踩坑（已修）

1. **Bean Validation 与服务层归一化口径不一致**：`ScopeMemberSaveCommand` 原来的 `@Pattern(^(USER|DEPT)$)`
   在 API 层先拦掉 ` user `（返回通用 400），服务层的归一化与去重逻辑永远走不到；
   改为 `(?i)^\\s*(USER|DEPT)\\s*$` 并补 Bean Validation 单测钉住。
2. **本地起服参数**：`WHALE_BI_SCOPE_AUTH_BASE_URL` / `WHALE_INTERNAL_TOKEN` 必须作为**环境变量**注入，
   写成 JVM `-D` 参数不会触发 Spring relaxed binding，会退回服务发现并报 43108；
   PowerShell 5.1 调 HTTP 时脚本文件需带 UTF-8 BOM，否则中文范围值入库变成乱码。

## 六、已知边界

1. 映射值域由数据开发维护，服务端只校验非空与长度，不校验「值在数据集列中是否真实存在」；
2. `DEPT` 授权用 auth 返回的可见部门集合，不做部门树递归展开（递归由 auth 的 `DEPT_AND_CHILD` 口径给出）；
3. 映射变更即时生效，但 auth 数据范围按 `whale.bi.scope.cache-ttl-seconds` 缓存，部门调整最长 5 分钟后生效；
4. 数值范围列按数字绑定，超 `long` 范围的映射值保留字符串，需由数据源方言比较。

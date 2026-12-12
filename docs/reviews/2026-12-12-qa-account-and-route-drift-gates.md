# QA 账号供给与网关路由漂移门禁（2026-12-12）

> 日期：2026-12-12
> 范围：上一轮 BI 部署接入评审留下的两条「非阻塞但反复踩」的事项：
> ① `qa_admin` 不随种子下发，导致新环境所有冒烟脚本登录 401；
> ② 兜底路由与 Nacos 制品之间没有漂移门禁，且 `build_nacos_routes.py --check` 从未被 CI 调用。
> 结论：两条都已收敛成**可重复执行的命令 + CI 门禁**，并做了负向验证。

## 一、问题

### 1.1 `qa_admin` 是一个「被声明但不存在」的账号

`deploy/backend/.env` 用 `QA_ADMIN_USER` / `QA_ADMIN_PASSWORD` 给 6 个冒烟脚本提供凭据：

```
scripts/bi-embed-chain-smoke.py      scripts/bi-embed-grid-setup.py
scripts/oa-pdm-chain-smoke.py        scripts/auth-admin-pages-smoke.py
scripts/profile-smoke.py             scripts/smoke/lib/common.ps1（PowerShell 侧）
```

但库里从来没有这个用户：

- auth 的 `V*` 迁移只建菜单 / 权限 / 网关白名单，**没有一条 `INSERT INTO sys_user`**；
- 内置 `admin` 由 `AdminPasswordInitializer` 首启时按**随机口令**轮换（只打印一次），
  拿不到稳定口令给脚本用，且它带 `must_change_password=1`。

于是每个新环境的固定动作是手工 `INSERT` 一遍。2026-12-12 BI 链路验收时这个动作做了两遍，
表现统一是：

```
[FAIL] 登录失败：HTTP 401
```

**这句 401 会把人带到「口令错了」的方向**，而真实原因是「账号不存在」。

### 1.2 路由制品漂移没有任何门禁

网关运行期把两份路由**按 id 合并**：兜底 `gateway-routes-fallback.yaml`（打进镜像）
与 Nacos 制品 `deploy/nacos/whale-gateway-routes.yaml`（权威源）。

制品少一条**不会报错**，只在真链路 404。2026-12-11 加 BI 路由时只改了兜底，制品停在 56 条，
`/bi/**` 靠兜底按 id 补齐才没暴露；而当时：

- `build_nacos_routes.py --check` 只校验**结构合法性**（多 pattern、缺 id/uri），不比对制品；
- 这个 `--check` **没有任何 CI 调用点**（`grep -r build_nacos_routes .github/` 为空）。

所以「制品漂移」这件事完全靠人工核账才发现。

## 二、方案

### 2.1 `scripts/dev/provision-qa-account.py`（幂等供给）

一条命令把「声明」变成「事实」：

```bash
PYTHONPATH=.toolchains/py python scripts/dev/provision-qa-account.py
```

设计要点：

| 关注点 | 做法 |
| --- | --- |
| 口令来源 | 只从 `QA_PASSWORD` / `.env` 的 `QA_ADMIN_PASSWORD` 读，**仓库不落明文** |
| 加密口径 | BCrypt `cost=12`，与 auth 侧 `PasswordEncoder` 一致 |
| 角色 | 按 `role_code` 解析（默认 `super_admin`），**不写死 role_id**；缺角色直接失败而非猜 |
| id 段 | 用户 id 从 `900000101` 起扫第一个空位（避开业务与种子 id），关联表取 `MAX(id)+1` |
| 写库范围 | 只动 `sys_user` / `sys_user_role` / `sys_user_tenant` 三张表的**该账号行** |
| 安全闸 | 只接受 loopback MySQL；跨网段要 `PROVISION_ALLOW_REMOTE=1`；`--dry-run` 可预演 |
| 自检 | 写完立即经网关真登录一次；网关不可达时退出码 **2**（= 已写入但未验证） |

`.env` 的 `MYSQL_HOST` 是给**容器**用的（`host.docker.internal`），宿主侧脚本用它连库会命中
另一个账号授权（实测 `root'@'host.docker.internal'` 被拒），因此脚本把这类容器别名收敛到
`127.0.0.1`，需要原样使用时用 `PROVISION_MYSQL_HOST` 覆盖。

### 2.2 `scripts/lib/qa_credentials.py`（把 401 变成可执行提示）

凭据解析与失败提示收敛到单一真源，三个 Python 冒烟脚本改为：

```python
user, password = qa_credentials.credentials()
...
if status != 200 or not token:
    print(qa_credentials.login_failure_hint(status, payload, user), file=sys.stderr)
```

失败提示按形态分流（这是本轮真正的价值——**同一个 401 不再被当成一种原因**）：

| 形态 | 提示要点 |
| --- | --- |
| `status == 0` | 网关不可达 + 起服与健康检查命令 |
| `401 / 403` | ① 口令错 → 核对 `.env`；② 账号不存在 → `qa_admin` 不是种子，去跑供给脚本 |
| 口令缺失 | `[SKIP]` + 供给脚本命令（退出码 2，不伪装成失败） |

### 2.3 `scripts/check-gateway-route-drift.py`（CI 门禁）

纯标准库（CI 不装 PyYAML），按行解析两份「机器生成、结构固定」的 YAML，比对：

- **id 集合**：只在兜底里 → 「制品缺失，Nacos 发布后真链路 404」；
  只在制品里 → 「制品残留，Nacos 故障时该路由消失」；
- **uri**：同 id 但指向不同服务 → 单独报（比条数断言更能抓到「换了一条」）；
- **零对象守卫**：任一侧解析到 0 条 **一律失败**，不能被当成「一致」放过。

同时给 `build_nacos_routes.py --check` 补上同样的漂移断言（开发者本地即可拦住），
并在 `code-quality.yml` 增 `gateway-route-drift` 作业。

## 三、验证

### 3.1 供给脚本

| 场景 | 命令 | 结果 |
| --- | --- | --- |
| 已就绪（幂等） | `provision-qa-account.py` | `[OK] 账号已就绪，无需变更` + `[PASS] 网关登录验证通过` |
| 新建账号 | `provision-qa-account.py --username qa_probe` | 建 `sys_user`/`sys_user_role`/`sys_user_tenant` 三行并登录通过 |
| 预演 | `--dry-run` | 打印动作清单且 `rollback`，不落库 |
| 依赖缺失 | 无 pymysql/bcrypt | `[SKIP]` + 完整安装命令（含 `.toolchains/py` 与 `PYTHONPATH`） |

临时账号 `qa_probe` 验证后已删除，库内只剩 `admin`(1) 与 `qa_admin`(900000101)。

### 3.2 路由漂移门禁（正向 + 五条负向）

正向：`[OK] 兜底与制品一致：57 条路由，id 与 uri 全部对齐`（rc=0）。

| 负向构造 | rc | 门禁输出 |
| --- | --- | --- |
| 制品删掉 `whale-bi`（复刻 2026-12-11 现场） | 1 | 制品缺失（只在兜底里）：**whale-bi** |
| 制品多一条 `ghost-route` | 1 | 制品残留（只在制品里）：ghost-route |
| 制品 uri 改成 `lb://whale-auth` | 1 | uri 不一致：whale-service-auth(兜底=…, 制品=…) |
| 制品只有注释（0 条路由） | 1 | 制品解析到 0 条，门禁无法判定 |
| 制品文件不存在 | 1 | 文件不存在 + 解析到 0 条 |

`build_nacos_routes.py --check` 同场景复验：临时替换制品 → rc=1 并指出 `whale-bi` 缺失，
还原后 rc=0、`git status` 无变化。

### 3.3 未验证

- `provision-qa-account.py --rotate`（强制重设口令）与「库内哈希漂移 → 自动重设」两条分支
  **未能在本机执行**：命令触发环境敏感审批（口令重设类操作被拦），非代码问题。
  两条分支共用同一 `if rotate or not password_ok:` 代码块，其中「哈希不一致」判别用的是
  `bcrypt.checkpw`；建议在有审批环境时补跑一次并回读 `password_updated_time`。
- 供给脚本**未进 CI**（依赖 pymysql/bcrypt 且会写库），它是环境准备命令，不是门禁。

## 四、教训

- **「被声明的凭据」必须有人负责落地**：`.env` 里写了 `QA_ADMIN_*`，就等于承诺「该账号存在」。
  一条从来没人执行的 `INSERT` 和没写是一样的，区别只是 401 时报错更像口令问题。
- **同一个 HTTP 码掩盖两种根因时，错误信息本身就是缺陷**：账号不存在与口令错都是 401，
  冒烟脚本却只打一句 `HTTP 401`，把排查方向直接带偏。提示要能**指向动作**。
- **「按 id 合并」这种容错语义会吃掉漂移信号**：合并让缺失不致命，也就让缺失不被发现。
  凡是合并式容错，都得有一条门禁盯住「两侧集合一致」。
- **门禁本身要被调用**：`--check` 写了 `--check` 却没进 CI，等于没有。本轮同时补了调用点。
- **零对象必须失败**：解析到 0 条与「完全一致」在集合比较里是同一件事，只有显式守卫能分开。

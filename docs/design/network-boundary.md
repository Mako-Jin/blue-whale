# 网关边界与业务端口收口清单（S-06）

- 日期：2026-10-27（2026-11-09 增补 GW-06 通配收口与 dev 令牌口径；2026-11-11 增补 auth 白名单陷阱与静态门禁）
- 关联：待办 S-06「绕过网关直连业务端口」
- 结论：这是**部署网络边界**问题，代码侧无法可靠替代；本清单作为上线前必检项。

## 0. 应用层两道防线（已落地，2026-11-09 实测）

部署边界之外，应用层已有两道防线，上线前需按「验收」章节复测：

1. **网关第一道（GW-06）**：`InternalApiDenyGlobalFilter` 对 `whale.gateway.internal-deny.patterns`
   命中的外部请求直接 403。patterns 已收敛为单段通配（`<单段>/internal/**`，星号不跨段）+
   `/audit/log/ingest/**`，覆盖全部服务的 `<service>/internal/**`；新服务内网端点按该命名约定
   自动纳管，无需改配置。`discovery.locator` 服务名前缀形态由过滤器剥前缀兜底（V-01）。
   实测：经网关访问任意服务 internal 端点均 403，非 internal 形态不受影响。
2. **服务侧第二道（V-02）**：`InternalTokenFilter`（common starter 自动装配，最高优先级）
   对 `/**/internal/**` 与 `/audit/log/ingest/**` 校验 `X-Internal-Token` 常量时间比较；
   服务间出站经 `InternalTokenSupport` 自动携带同源令牌。令牌解析：`bluewhale.internal-token.token`
   优先，回退环境变量 `WHALE_INTERNAL_TOKEN`。**dev 未配置令牌时 fail-open（InternalTokenGuard
   告警），非 dev 拒绝启动**——本地联调由 `.toolchains/start-all-services.ps1` 统一注入
   `WHALE_INTERNAL_TOKEN`（联调占位值），生产必须替换为随机值并同样注入各服务实例。
3. **auth 的 Spring Security 白名单（第三处，易漏）**：`whale-service-auth` 是唯一启用
   Spring Security 的服务，内网端点必须同时在 `SecurityConfig.permitAll` 里显式列出
   （`/tenant/v1/internal/**`、`/user/v1/internal/**`、`/dept/v1/internal/**`）。漏配时 Spring Security
   会在令牌过滤器之前返回 401 —— 端点「写了但永远打不通」，且调用方多数把 401 折算成空数据，
   **不报错也不告警**（2026-11-10 的 `/dept/internal/**` 就是这样静默了数月，影响 OA 的
   审批人/部门解析）。新增 auth 内网控制器必须同步白名单。

   另注意两条 `**` 语义不同：网关 `/*/internal/**` 的星号**不跨段**，`/**/internal/**`
   跨段。auth 自 Wave 6.33 起内网端点版本化（`/user/v1/internal/**`，版本段在 `internal` 之前），
   网关因此额外声明 `/*/*/internal/**`（首段服务、次段版本）。因此 `/twin/notify/internal/x`
   这类多段命名网关拦不住，只剩令牌一层——内网端点一律按 `/<service>[/vN]/internal/**` 命名。

### 0.1 按服务签发令牌 + 租户白名单（P0-1，2026-11-21）

共享令牌只能证明「来自内网」，无法阻止**持有令牌的服务**伪造 `X-Tenant-Id` 跨租户操作。
starter 现支持按服务签发模式（`InternalTokenProperties#issuers`）：

- 请求头值改为 `<服务ID>.<密钥>`；服务端按服务 ID 查表，密钥常量时间比较；
- 非平台服务必须携带 `X-Tenant-Id`，且落在该服务 `tenants` 白名单内，否则 403；
- 平台级服务（定时任务、归档等跨租户场景）显式配置 `platform: true`；
- 出站侧配置本服务身份 `issuer-id`/`issuer-secret`，`InternalTokenSupport` 自动发送；
- **未配置 `issuers` 时保持共享令牌行为**，可按服务分批切换；配置 `issuers` 后共享令牌不再被接受。

```yaml
bluewhale:
  internal-token:
    issuer-id: mall                  # 本服务出站身份
    issuer-secret: ${WHALE_INTERNAL_TOKEN_MALL}
    issuers:                         # 本服务信任的入站调用方
      mall:
        secret: ${WHALE_INTERNAL_TOKEN_MALL}
        tenants: [1001, 1002]        # 仅允许这些租户
      job:
        secret: ${WHALE_INTERNAL_TOKEN_JOB}
        platform: true               # 平台级：允许跨租户
```

配置错误（密钥为空、非平台服务无 tenants、`issuer-id`/`issuer-secret` 只配一半、服务 ID 含 `.`）
由 `InternalTokenGuard` 启动即拒绝。部署侧仍需按第 1～2 节收敛网络可达性——应用层令牌是
网络边界的补充，不是替代。

**支付首批启用（B5）**：

- 应用配置：`whale-service-pay` 与 `whale-mall` 的 `application-issuer.yml`，
  仅在 profile 含 `issuer` 时生效；商城调消息服务等其余下游仍用共享令牌（`PayInternalClient` 按目标显式指定身份）。
- 编排叠加：`deploy/backend/docker-compose.pay-issuer.yml`，密钥由环境注入，
  未设置时 compose 直接失败（不做半配置启停）：

  ```bash
  export WHALE_PAY_ISSUER_SECRET=<随机值>
  export WHALE_MALL_ISSUER_SECRET=<另一随机值>
  docker compose -f docker-compose.services.yml -f docker-compose.pay-issuer.yml up -d pay mall
  ```

- 网络策略：`deploy/backend/k8s/pay-network-policy.yaml` 只允许 `app=mall` 与监控访问支付 `8086`。
- 验收：`python scripts/bw-pay-internal-boundary-smoke.py`（无令牌/共享令牌/跨租户越权均 403，
  白名单租户 200）；令牌层 403 口径另有 `InternalTokenFilterTest` 单测回归。

## 1. 风险

业务服务（auth、contract、job、archive、alert、erp/mes/pdm/oa、workflow 等）默认直接监听 `8081+` / `9001+`。
若这些端口对办公网或公网可达，调用方可以绕过网关：

- 伪造 `X-User-Id` / `X-Tenant-Id` / `X-Roles` 等内部头；
- 跳过令牌撤销、租户状态/到期、限流、IP 白名单、审计入口校验；
- 直接访问 `/internal/**` 内部接口（部分接口仅靠内网假设保护）。

## 2. 必须满足的部署条件

1. **仅网关对公网暴露**：负载均衡/Nginx/云安全组只放行 `443`（及本机回环的 `8080`）。
2. **业务端口只监听内网或回环**：
   - 单机部署：`server.address=127.0.0.1`，或防火墙仅允许本机/容器网络；
   - 容器部署：不写 `ports:` 映射，仅通过 compose 内部网络访问（网关在同一网络用服务名转发）。
3. **禁止办公网直连业务端口**：确需调试时使用 SSH 隧道/跳板机，不长期开放安全组。
4. **内部接口再收敛**：`/internal/**` 仅允许网关与服务间调用来源；至少配置来源网段白名单。
5. **网关必须净化入站头**：客户端传入的 `X-User-Id`、`X-Tenant-Id`、`X-Roles` 等一律覆盖/剔除（P1-13 已实现）。

## 3. 推荐配置示例

### 3.1 Spring Boot 仅监听回环

```yaml
server:
  address: ${SERVER_ADDRESS:127.0.0.1}
```

容器内需要被网关访问时改为容器网段地址，不要使用 `0.0.0.0` 映射到宿主机公网。

### 3.2 Docker Compose

```yaml
services:
  whale-contract:
    # 不声明 ports，仅同网络内可达
    networks: [bluewhale]
```

### 3.3 主机防火墙（示例）

```bash
# 仅放行网关 8080/443，其余业务端口拒绝外部访问
iptables -A INPUT -p tcp --dport 8080 -s 10.0.0.0/8 -j ACCEPT
iptables -A INPUT -p tcp --dport 8080 -j DROP
iptables -A INPUT -p tcp --dport 8081:9100 -j DROP
```

云环境用安全组实现同样效果；Nginx 只反代网关，不配置业务服务 upstream。

## 4. 验收

- 从办公网 `curl http://<业务IP>:9006/contract/...` 必须超时/拒绝；
- 从办公网 `curl https://<域名>/api/...` 正常经网关鉴权；
- 直连业务端口伪造 `X-User-Id: 1` 不得返回成功；
- 变更后更新部署手册与本清单版本。

## 5. 自动化验收

在部署外部视角执行：

```powershell
pwsh -NoProfile -File scripts/smoke/bw-network-boundary-check.ps1 `
  -PublicHost app.example.com `
  -GatewayBaseUrl https://api.example.com/api
```

脚本会逐端口检查默认业务端口不可达，并走网关验证“无令牌 + 伪造身份头”被拒绝。
`-PublicHost` 禁止使用 `localhost`/回环地址；自签证书环境可临时加 `-SkipCertificateCheck`，
生产验收不要开启。

## 6. 静态门禁（2026-11-11 起为 CI 阻断项）

上面三处口径靠人眼读代码对不齐（三份配置分散在网关、starter、auth），因此加了静态核对：

```bash
python scripts/check-internal-boundary.py          # 全量核对
python scripts/check-internal-boundary.py --verbose # 逐条打印内网端点
```

检查项：网关收口覆盖、服务令牌模式覆盖、auth 白名单覆盖、内网控制器不得标
`@RequirePermission`（服务间调用没有用户权限码，标了必 403）、CI 里 `working-directory`
指向的目录是否存在。CI 作业名 `internal-boundary`（`.github/workflows/code-quality.yml`）。

**口径基准只认一处（2026-11-28 修）**：脚本早先自带 `DEFAULT_GATEWAY_PATTERNS` /
`DEFAULT_TOKEN_PATTERNS` 两份常量，与 `InternalApiDenyProperties` 的字段初值分叉（代码默认
`/*/internal/**` 一条，脚本自认两条）。yml 一旦丢了 `patterns`，运行时只剩单段通配、版本化端点
`/<service>/v1/internal/**` 外部可直达，而脚本按自己的两条继续判绿——实测该场景下 57 条端点
失守仍报 PASS。现改为：yml 未声明时读属性类的字段初值作为基准，属性类解析不到直接 FAIL
（无可信基准不允许判绿）。同理 auth 白名单改为遍历全部 `requestMatchers(...).permitAll()`，
解析为空即 FAIL。

当前基线：128 条内网端点 / 26 个前缀全部三层一致；`/alert/v1/internal/prometheus` 为
WARN（Alertmanager 入站自带 webhook token，属设计的令牌豁免）。

静态门禁与本文第 5 节的部署侧取证互补：前者保证「配置口径对齐」，后者证明「网络上真的拦得住」，
上线前两者都要过。

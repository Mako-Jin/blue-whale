# whale-service-im WebSocket 多实例部署

## 1. 适用范围

whale-service-im 的聊天通道 `/im/ws` 支持多实例部署。世界频道 `/im/world` 仍按场景键做实例粘性，
不在本文的定向推送范围内。

## 2. 推送路径

```
业务线程
  └─ ImPushDispatcher
       ├─ 本地有该用户连接 → WsSessionRegistry 直接投递
       └─ 本地没有          → WsRouteTable 查用户所在实例
                                 └─ WsPushRelay 发布到 whale:im:ws:push:{实例}
                                        └─ 目标实例的 RedisMessageListenerContainer
                                               └─ 本地会话投递
```

- 路由键：`whale:im:ws:route:{userId}` → `instanceId`，默认 TTL 120 秒。
- 用户连接建立、每次心跳（`ping`）都会续期路由；最后一个连接断开时删除。
- 每个实例只订阅自己的频道，**不会向所有实例广播**，投递量不随实例数放大。

## 3. 关键配置

| 配置项 | 环境变量 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `whale.im.instance-id` | `WHALE_IM_INSTANCE_ID` | `random.uuid` | 实例唯一标识，K8s 建议注入 Pod 名 |
| `whale.im.ws.relay-enabled` | `WHALE_IM_WS_RELAY_ENABLED` | `true` | 单实例部署可关闭，省掉 Redis 订阅 |
| `whale.im.ws.route-ttl-seconds` | `WHALE_IM_WS_ROUTE_TTL_SECONDS` | `120` | 必须大于客户端心跳间隔 |
| `whale.im.ws.heartbeat-seconds` | `WHALE_IM_WS_HEARTBEAT_SECONDS` | `30` | 下发给客户端的心跳建议值 |

## 4. 部署要求

1. **注入稳定实例标识**：`WHALE_IM_INSTANCE_ID` 使用 Pod 名或主机名，不要保留随机值，
   否则实例重启后路由键会残留到 TTL 到期。
2. **网关粘性（推荐）**：对 `/im/ws` 按 `userId` 做一致性哈希或会话保持。定向推送已经能
   处理跨实例，但粘性能减少 Redis 往返，并让同一用户的多端尽量落在同一实例。
3. **Redis 必须是共享实例**：所有 whale-service-im 实例连同一套 Redis；路由与频道依赖它。
4. **优雅停机**：注册表会以 `SERVICE_RESTARTED` 主动关闭连接；`terminationGracePeriodSeconds`
   建议不小于 60 秒，给客户端重连留出窗口。

## 5. 故障与降级

| 场景 | 行为 |
| --- | --- |
| Redis 不可用 | 路由查询返回 `null`，只投本地；消息仍已落库，客户端 `afterSeq` 补拉 |
| 路由键缺失（用户刚连上/已过期） | 该帧丢弃，依赖补拉；下一次心跳会重建路由 |
| 目标实例已下线、路由未过期 | 帧丢弃，最多持续一个路由 TTL（默认 120 秒） |
| `relay-enabled=false` | 退化为单实例语义，远端用户收不到实时帧 |

## 6. 排查

- **多实例下部分用户收不到实时消息**：确认 `WHALE_IM_INSTANCE_ID` 各实例唯一且非空；
  `redis-cli GET whale:im:ws:route:{userId}` 是否指向该用户实际连接的实例。
- **日志出现「跨实例 WS 推送失败」**：检查 Redis 连通性与频道订阅是否建立。
- **用户显示在线但收不到消息**：先看路由键是否过期，再看该实例 `im.ws.connections` 指标。

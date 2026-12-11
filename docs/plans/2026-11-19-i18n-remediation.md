# 国际化整改落地（P0–P2 后端已收口）

> 依据 [2026-11-19-i18n-audit.md](../reviews/2026-11-19-i18n-audit.md) 的差距分级执行。
> P0 + P1 + P3 网关与 P2 全部业务服务已完成；仅剩 DTO 校验文案、前端其余页面与 P3 运维服务。
> 除 P2 第四批为支持自定义 int 错误码给 `BizException` 补了一个重载外，未再改公共代码。

## 一、需求项

| 编号 | 级别 | 需求 | 验收口径 |
| --- | --- | --- | --- |
| R-01 | P0 | 打通错误响应 i18n 链路：`ErrorCode` 增加 `messageKey`，`GlobalExceptionHandler` 注入 `MessageSource` 并按请求 Locale 解析，未命中回落中文常量 | `Accept-Language: en-US` 时 401/403/404/405/参数错误/业务异常返回英文；缺省中文 |
| R-02 | P0 | 语言上下文透传：网关解析 `Accept-Language` 并写入 `X-Lang`，服务端过滤器写入 `LocaleContextHolder`，请求结束清理；异步线程显式传递 | 带 `X-Lang: en-US` 或 `Accept-Language: en-US` 的请求命中英文；异步落库线程语言一致 |
| R-03 | P1 | 公共错误码资源包：`i18n/common/messages{,_zh_CN,_en_US}.properties` 随 starter 分发，覆盖通用错误码 | 未接入 i18n SDK 的服务同样能返回英文公共错误 |
| R-04 | P1 | 管理端前端 i18n 框架：轻量字典 + Provider，语言持久化，antd / dayjs 语言同步，登录页与导航/通用文案接入 | 切换语言后登录页、导航、系统提示即时生效；默认中文 |
| R-05 | P1 | 前端请求携带语言：统一 HTTP 客户端注入 `X-Lang` / `Accept-Language` | 浏览器切英文后，后端错误消息为英文 |

## 二、完成项

- [x] R-01 `ErrorCode` 增加 `messageKey`；`GlobalExceptionHandler` 走 `MessageSource` → 公共资源包 → 中文兜底三级解析
- [x] R-01 公共错误码资源包（starter `i18n/common/messages*`），新增 `CommonMessageResolver`
- [x] R-02 网关 `LocaleGlobalFilter` 归一化并注入 `X-Lang`（默认 zh-CN）
- [x] R-02 服务端 `LocaleContextFilter` 写入 `LocaleContextHolder`，`HIGHEST_PRECEDENCE + 5` 早于身份上下文
- [x] R-02 异步传递：`LocaleContextTaskDecorator` + `CompositeTaskDecorator` 接入审计/日志线程池
- [x] R-04 admin 轻量 i18n（`src/i18n`）：字典、`I18nProvider`、`useI18n`、`LanguageSwitcher`、antd/dayjs 同步、`localStorage` 持久化
- [x] R-04 登录页、主框架导航/头部/提示文案迁移；动态菜单文案仍由后端下发
- [x] R-05 `@bluewhale/http` 支持 `getLocale`，admin 注入当前语言头
- [x] 单测：`CommonMessageResolverTest`、`LocaleContextFilterTest`、`LocaleGlobalFilterTest`、`GlobalExceptionHandlerTest` 英文化断言、admin `translate.test.ts`
- [x] 更新审计文档进度、开发日志；构建 + lint + 单测通过后提交推送

### P2 第一批（服务级资源包 + 关键页面）

- [x] `BizException` 支持 `(ErrorCode, messageKey, 中文兜底, args...)` 构造，`GlobalExceptionHandler` 透传占位参数
- [x] 7 个核心服务接入 `whale-i18n-sdk` 并启用 `whale.i18n`（enabled/auto-init/module-scan）
  - message：12 键 / 12 处改写
  - workflow：41 键 / 55 处改写
  - form：11 键 / 12 处改写
  - job：7 键 / 7 处改写
  - im：35 键 / 44 处改写
  - mail：35 键 / 37 处改写
  - pay：7 键 / 7 处改写
  - 合计 148 键、174 处业务异常迁移；中文兜底逐字保留，`getMessage()` 行为不变
- [x] 每个服务三份资源文件（`messages` / `messages_zh_CN` / `messages_en_US`）键集完全对齐
- [x] admin 前端第二批：仪表盘（Home）文案迁移；登录页、导航、头部已于 P1 完成

### P2 第二批（拼接型消息）

- [x] 七个核心服务 82 处 `"中文" + 变量` 改为 `(ErrorCode, messageKey, 原中文表达式, args...)`：
  资源包用 `{0}` / `{1}` 占位，原表达式继续作为 `getMessage()` 与中文兜底
- [x] 新增 74 个键：message 21、workflow 9、form 5、job 12、im 1、mail 21、pay 5
- [x] 资源文件键数更新为 message 33 / workflow 50 / form 16 / job 19 / im 36 / mail 56 / pay 12，
  三份文件键集逐服务比对一致
- [x] 校验脚本确认所有键化异常引用的键均在对应服务资源包中存在

### P3（网关统一错误响应）

- [x] 新增 `GatewayMessageResolver`：网关自带 `i18n/gateway/messages{,_zh_CN,_en_US}.properties`
      （12 键，三份键集一致），语言口径复用 `LocaleSupport`（`X-Lang` → `Accept-Language` → 默认中文）
- [x] 12 处短路文案本地化：JWT 401 / 路径封禁 403 / 强制改密 403、WS ticket 401、
      actuator 内网限制 403、治理端点鉴权 403、内网接口屏蔽 403、限流 429、熔断 503，
      以及异常兜底的路由 404 / 下游 404 / 502-504 / 500
- [x] 资源未命中时回落调用方中文原文，默认展示与既有断言零变化
- [x] 新增 `GatewayMessageResolverTest`（5 例）与 `GatewayExceptionHandlerTest` 英文断言 1 例

### P2 第三批（scene / music / video / agent / assistant / iot）

- [x] 六个服务接入 `whale-i18n-sdk` 并开启 `whale.i18n`（enabled/auto-init/module-scan）
- [x] 键数 scene 2 / music 6 / video 8 / agent 21 / assistant 15 / iot 18，合计 62 键；
      业务异常按 `(ErrorCode, messageKey, 原中文, args...)` 键化，三份资源键集一致
- [x] 各服务 `mvn test` + `checkstyle:check` 通过

### P2 第四批（archive / doc / forum / map / twin）

- [x] 五个服务接入 SDK，键数 archive 32 / doc 65 / forum 77 / map 35 / twin 39，合计 248 键
- [x] 直接构造的业务异常约 250 处键化；doc 另有 77 处 `DocErrorCode.exception(int)` 调用，
      通过「错误码 → 文案键」映射在 `exception(int)` 内统一携带键，调用方零改动
- [x] `BizException` 新增公开重载 `(int code, messageKey, 中文兜底, args...)`：
      forum 30xxx、map 围栏码等自定义 int 错误码也能键化，**码值与前端契约不变**；
      `new BizException(String)` 统一改为 `ErrorCode.SYSTEM_ERROR`（状态码仍 500）
- [x] 三份资源文件键集逐服务比对一致，代码引用键零缺失（配置键、定时任务 code 属预期误报）

### P2 第五批（DTO 校验文案试点：forum）

- [x] 核实 Spring Boot 4 `ValidationAutoConfiguration` 默认用 `MessageSourceMessageInterpolator`
      包装容器 `messageSource`，插值按 `LocaleContextHolder` 解析，无需自定义 Validator Bean
- [x] forum 9 个 DTO、43 处校验注解改为 `{validation.forum.<领域>.<字段>-<约束>}`，
      新增 41 键（区间约束复用同一键）；三份资源包键集一致（118 键），引用键零缺失
- [x] 新增 `ValidationMessageI18nTest` 2 例，覆盖 zh-CN / en-US 解析
- [x] 中文文案逐字保留；`mvn test` + `checkstyle:check` 通过

### P2 第六批（DTO 校验文案：im / pay / agent / scene / assistant）

- [x] 五个服务共 66 处校验文案键化：im 12、pay 16、agent 1、scene 19、assistant 18
- [x] 各服务三份资源包追加 `validation.<module>.*` 键，键集一致、代码引用零缺失
- [x] 五个服务 `mvn test` + `checkstyle:check` 全部通过

### P2 第七批（DTO 校验文案：music / mail / twin）

- [x] 三个服务共 98 处校验文案键化：music 33、mail 32、twin 33
- [x] 三份资源包键集一致（music 39、mail 88、twin 72），引用键零缺失；重复文案复用同一键
- [x] 三个服务 `mvn test` + `checkstyle:check` 全部通过

### P2 第八批（DTO 校验文案：iot / video）

- [x] 两个服务 73 处校验文案键化：iot 38 处 / 36 键、video 35 处 / 34 键
- [x] 三份资源包键集一致（iot 54、video 42），引用键零缺失
- [x] 两个服务 `mvn test` + `checkstyle:check` 全部通过

### P2 第九批（DTO 校验文案：archive / doc / map）

- [x] 三个服务共 151 处校验文案键化：archive 47 处 / 40 键、doc 51 处 / 47 键、map 53 处 / 49 键
- [x] 三份资源包键集一致（archive 72、doc 112、map 84）；中文原文逐字命中、引用键零缺失
- [x] 三个服务 `mvn test` + `checkstyle:check` 全部通过

### P2 第十批（DTO 校验文案：message / form / job / workflow）

- [x] 四个核心服务共 307 处校验文案键化：message 63 处 / 61 键、form 80 处 / 65 键、
      job 88 处 / 54 键、workflow 76 处 / 47 键
- [x] 三份资源包键集一致（message 94、form 81、job 73、workflow 97）；引用键零缺失
- [x] 四个服务 `mvn test` + `checkstyle:check` 全部通过

### P2 第十一批（auth / file：业务异常 + DTO 校验文案）

- [x] 复用既有 `whale-i18n-sdk`（两服务均已接入并开启 `whale.i18n`），补齐 `i18n/auth`、`i18n/file` 资源包
- [x] auth：业务异常按 `auth.<领域>.<原因>` 键化，DTO 校验按 `validation.auth.<领域>.<字段>-<约束>` 键化
- [x] file：业务异常按 `file.<领域>.<原因>` 键化，DTO 校验按 `validation.file.<领域>.<字段>-<约束>` 键化
- [x] 三份资源文件键集逐服务对齐；中文兜底逐字保留，既有断言与默认中文展示不变
- [x] 各服务 `mvn test` + `checkstyle:check` 通过（auth 已复核）

### P2 第十二批（admin 前端页面国际化）

- [x] 字典按业务模块拆分至 `src/i18n/messages/`，`defineMessages` 保证英文逐键覆盖，`messages/index.ts` 聚合
- [x] 单测公共渲染补 `I18nProvider`，`setup.ts` 固定中文语言，既有中文断言不受影响
- [x] 认证与权限：部门、菜单、权限页迁移
- [x] 租户：租户列表 / 租户配置 / 成员列表迁移
- [x] 系统认证侧：品牌、登录历史、OAuth 客户端、密码策略迁移
- [x] 系统运营侧：权限策略、角色约束、会话、用户组、个人资料迁移
- [x] 参数配置、网关访问控制迁移
- [x] 档案、智能助手、消息中心迁移
- [x] 定时任务全部页面与弹窗迁移
- [x] 文件管理、支付订单、组件示例迁移
- [x] 音乐运营全部页面迁移
- [x] 视频运营全部页面迁移
- [x] `pnpm --filter whale-admin` lint / test / build 通过
- [x] 三员分立文件（`RoleList.tsx`、`UserList.tsx`、`api/role.ts`）不纳入本批


## 三、待做项（P2 剩余 / P3）

| 级别 | 事项 | 说明 |
| --- | --- | --- |
| P2 | 前端其余应用 | admin 页面已完成（三员分立文件除外）；`platform-apps` 子应用、portal 与 `elemental` / `games` / `ops` 按模块分批 |
| P3 | 运维服务 | audit / monitor / alert 视对外暴露程度再定 |

## 四、已修正问题项

| 问题 | 处理 |
| --- | --- |
| `GlobalExceptionHandler` 直接 `Result.fail(code, 中文常量)`，资源包无消费方 | 改为按 Locale 解析，保留中文兜底 |
| 服务端无 `LocaleContextHolder` 解析，`Accept-Language` 被忽略 | 新增过滤器，网关统一注入 `X-Lang` |
| 未接入 i18n SDK 的服务拿不到公共错误文案 | 公共资源包随 starter 分发，`CommonMessageResolver` 独立解析 |
| 前端零 i18n、antd 内置文案与页面语言不一致 | 引入轻量字典 + `ConfigProvider locale` + dayjs locale 同步 |
| 业务异常无法携带国际化键（仅通用错误码可翻译） | 扩展 `BizException` 键 + 兜底 + 占位参数构造器，handler 统一定位解析 |
| 网关 401/403/429/503 等短路响应文案硬编码中文，英文请求仍返回中文 | 新增网关自有资源包与 `GatewayMessageResolver`，12 处短路文案按请求语言解析 |

## 五、验证结果

- `mvn -o -pl whale-common/whale-common-core,whale-common/whale-spring-boot-starter -am test`：BUILD SUCCESS；
  新增/更新单测 10 例（`LocaleSupportTest` 3、`CommonMessageResolverTest` 3、`LocaleContextFilterTest` 3、
  `GlobalExceptionHandlerTest` +1）。
- `mvn -o -pl whale-services/whale-service-gateway -am test`：BUILD SUCCESS，网关 211 例全绿
  （新增 `LocaleGlobalFilterTest` 3 例）。
- `mvn ... checkstyle:check`：4 个改动模块 0 违规。
- P2：message / workflow / form / job / im / mail / pay 七个服务 `mvn test` 与 `checkstyle:check` 全部成功；
  全后端 `mvn -o -DskipTests compile -T 1C` BUILD SUCCESS。
- P2 第二批：上述七个服务拼接型消息键化后 `mvn test` 与 `checkstyle:check` 再次全部成功；
  资源包键集与代码引用键的比对脚本零缺失。
- P3：`mvn -o -pl whale-services/whale-service-gateway test` BUILD SUCCESS（新增 6 例），
  `checkstyle:check` 0 违规；三份网关资源文件键集一致。
- P2 第三、四批：scene / music / video / agent / assistant / iot 与
  archive / doc / forum / map / twin 共 11 个服务 `mvn test` + `checkstyle:check` 全部成功；
  三份资源键集比对 0 差异，代码引用键零缺失；`whale-common-core` 新增构造器单测 1 例，
  checkstyle 0 违规（原全量构造器与 `(int, String, String, Object...)` 同为 `Object[]` 擦除，
  已合并为单一全量构造器，`getMessage()` 行为不变）。
- 全后端 `mvn -o -DskipTests compile -T 1C` BUILD SUCCESS。
- `pnpm --filter @bluewhale/http build`、`pnpm --filter whale-admin lint`、
  `pnpm --filter whale-admin test`（12 文件 / 56 例全绿）、`pnpm --filter whale-admin build`：全部通过。

## 六、后续计划（2026-11-24）

### I18N-01 概览去「中文原文即 key」

**问题**：`OverviewLocalizer` 当前把中文原文直接当词条键，并用中文模板正则反解动态参数。
中文一旦改字，缓存中的旧快照、数据库词条与英文包会同时失配；中文也不具备 key 应有的稳定性。

**方案**：改为「稳定语义 key + 参数」，分四阶段落地，每阶段保持中文兜底不变。

| 阶段 | 内容 | 验收口径 |
| --- | --- | --- |
| P1（本轮） | 新增 `OverviewKeys` 按 `service/nodeKey/条目 key` 推导语义键；`OverviewLocalizer` 优先按键解析，动态参数从该键的中文模板反解；`OverviewAlert` / note 增加可选业务 key；迁移 `MessageOverviewProvider` 试点 | 英文请求下消息概览的标题、副标题、KPI、图表、入口、告警、说明全部走语义键；原快照不被修改；老 provider 行为零变化 |
| P2 | 逐服务迁移剩余 30 个 provider，补齐 `<service>.<nodeKey>.*` 词条 | 每个服务迁移后删掉该服务独有的中文键，门禁转绿 |
| P3 | 删除中文键兼容分支与 `overview-dynamic-templates.txt`，本地化只认语义键 | 源码中不再出现「中文即键」的注册表 |
| P4 | 门禁升级：新增代码禁止提交中文键；未键化的展示文案直接失败 | `scripts/i18n/check_overview_keys.py` 全量通过（P3b 起中文键已删除，这是唯一口径） |

**兼容策略**：P1/P2 保留中文键查询作为第二级回退，未迁移的 provider 无需改动；
新键未命中时仍返回中文原文，不会出现半截英文。

**P1 已落地（2026-11-24）**：新增 `OverviewKeys`；`OverviewLocalizer` 改为「语义键优先 →
中文原文键回退」；`OverviewAlert`/说明新增可选业务 key；`MessageOverviewProvider` 试点
（标题、副标题、KPI、图表、入口、告警、说明均走语义键）。`OverviewLocalizerTest` 新增
3 例覆盖「兜底值不同仍按键翻译」「动态参数反解」「消息概览整屏英文化」；
`check_overview_messages.py` 兼容带 key 的 `note`/`alert` 重载，门禁 515 条全绿。
（该脚本已于 P3b 删除，扫描逻辑保留为 `overview_scan.py`，判定并入 `check_overview_keys.py`。）

**P2 + P4 已落地（2026-11-27）**：30 个 provider 与数枢殿聚合器全部迁到语义键。

- **工具**：`scripts/i18n/overview_keys.py`（共享扫描 / 键推导 / properties 读写）、
  `gen_overview_keys.py`（扫描源码生成词条，`--write` 落库）、
  `check_overview_keys.py`（门禁，`--record` 重录白名单）、
  `overview-key-exceptions.txt`（只减不增的未键化白名单）。
- **规模**：484 条语义键（三份包各 487 条）；164 处 `note`/`alert` 补业务 key。
  未键化仅 4 条：party 三个 KPI 的 hint 在「空态 / 有数据」两套文案间二选一，
  单一键承载不了，退回中文原文键。
- **顺带修掉三处从未被覆盖的漏译**：13 个「近 {0} 日X」图表标题（chart title 的动态拼接
  不在旧门禁扫描范围）、数枢殿 8 条 KPI/图表文案（聚合器不是 `*OverviewProvider`，
  旧门禁完全没扫到）、聚合器 4 条告警与说明。
- **subtitle 刻意不键化**：多数服务的副标题是「静态底 + 动态后缀」
  （`subtitle() + " · " + 日期`），语义键只能承载其中一段，命中后会把后缀整段丢掉；
  中文原文键的反解路径能翻译片段再拼回，改键是退步。P1 手写的
  `overview.message.tongzheng-hall.subtitle` 按「手工保留键」原样留着。
- **白名单只减不增**：新增未键化文案、白名单条目已键化或原文案已改，三种情况门禁都判失败。
  4 项负向验证（删词条 / en 值写中文 / 白名单留失效项 / 漏登记）均精确报红后回拷。
- `check_overview_messages.strip_comments` 改为「注释替换成等长空白」（原实现直接删除，
  会让行号与字符偏移和源文件错位，迁移脚本无法按偏移回写源码）。
- **未覆盖**：`String.format(Locale, "格式化串", …)` 形态的文案（如文件服务回收站容量告警），
  参数顺序绑在格式化串里，键化要先改写法，留到 P3 一并处理。

**P3 前置已落地（2026-11-27 续）**：覆盖到 100%，白名单清零（0 条），可以进入删键阶段。

- **规模**：543 条语义键（三份包各 546 条），未键化 **0**、同键多文案 **0**。
- **补掉四类解析盲区**（此前是「扫不到 = 静默漏译」，既不出词条也不进白名单）：
  1. `String.format(Locale.X, "模板 %.1f", …)` —— 实参是方法调用而非字面量，旧解析一律跳过。
     现按「取格式串、`%%` 还原成 `%`、占位按出现顺序编号」统一成 `{n}` 模板；
     涉及登录失败占比与回收站容量两条告警。
  2. 三元 `cond ? A : B` —— 旧解析按 `+` 切段，会把 `cond ? null : "甲 " + x + " 人"`
     切碎成 `{0}{1} 人`，**把漏扫伪装成已键化**（注册表里那两条垃圾模板就是它的产物）。
     现三元先于拼接判定，只在一支可求值时采用该支。
  3. 图表横轴写在变量里（`List<String> categories = List.of(...)` 后再传给 chart）——
     旧实现只看实参内的字面量，39 条状态标签（已发布 / 已完成 / 退款中…）全部没键。
     现按「调用点之前最近一次同名声明」回溯，天然按方法作用域生效。
  4. 多序列图把每条 series 各写一个实参（`chart(..., s1, s2)`）—— 旧实现只看第 6 个实参。
- **新增两道防漏网**：
  - **未解析登记**：`note`/`alert`/KPI/图表实参里含中文但求不出文案时，直接报错并给出
    文件、行号、原文。这条是这次真正堵住的洞——解析器返回 `None` 原本是静默的。
  - **交叉校验**：文案门禁扫得到的每条中文，语义键门禁也必须扫得到，否则失败。
- **6 处「状态 vs 数据摘要」三元统一成数据摘要**（状态类文案归 `note`）：
  lms `尚无在职人数` / `尚无人开始学` / `本月无人参考`、mes `无台账`、oa `今日无汇总`、
  file `未过保留期`。规则：**`hint` 只承载口径与数据摘要，状态放 `note`**——
  同一个 hint 键两种文案，语义键就退化成位置键，删中文键后必有一条翻不出去。
- **party 空态**：四张牌各写一句「党务看板还没有数据」改为 `note("empty", …)` 一处，
  空态 hint 留空（`@JsonInclude(NON_NULL)` 下前端自然不渲染）。
- **crm**：`本月未设目标` 从 `target-rate` 的 hint 移到 `note("target-missing", …)`。
- **auth**：`login-fail-ratio` 告警此前连业务 key 都没有（走位置键 `alert.<序号>`，
  告警条数一变就错位），已补。
- 清理 `{0}{1} 人` / `{0}{1} 台` 两条错误模板及其词条。
- 5 项负向验证均精确报红后回拷：关掉格式化串解析 / 关掉三元解析 / 关掉横轴变量回溯 /
  恢复两支都可求的三元（应报未解析）/ 回归后的全量门禁。

**P3a（2026-11-27 已落地）：subtitle 整体键化，推翻"subtitle 不可键化"的旧结论**。
旧结论（本文件上方 P2 段"subtitle 刻意不键化"）建立在「语义键只能装静态底」的假设上，
但 P1 的 `overview.message.tongzheng-hall.subtitle=消息投递 · {0}` 早已证明语义键可整体
承载「静态底 + `{n}` 后缀」，`resolveKeyed` 能反解参数。P3a 按此样板把 30 个 provider 的
副标题全部键化：

- `overview_keys.collect()` 把 `subtitle()` 方法调用/中文常量替换为静态底字面量，还原出
  完整模板（静态如 `合同印章 · 契约台账`、动态如 `审计留痕 · {0}`、多段如
  `人事考课 · {0} ~ {1}`）；`build()` 不再跳过 subtitle。语义键 543 → **573 条**。
  数枢殿两条 subtitle（空配置分支只有底、有数据分支带后缀）取更长的完整句建键。
- `gen_overview_keys.subtitle_english()` 用「静态底译文 + 后缀模板译文」拼接英文
  （`{0} · 契约台账` → `{0} - Contract Ledger`），数枢殿底含 ` · ` 且无原文键，
  用 `SUBTITLE_MANUAL` 手工给出。三包各新增 29 条，零删除。
- `check_overview_keys` 把 subtitle 纳入三包校验；交叉校验排除 subtitle（老门禁按旧口径
  产片段，新门禁按完整模板，文本必然不同），新增 `check_overview_messages.subtitle_fragments()`
  供排除。`OverviewLocalizer` 无需改动，`localize()` 早已用 `OverviewKeys.subtitle(...)`。
- 验证：`check_overview_keys` 573 条三包齐备、`check_overview_messages` 528 条双绿；
  负向验证删英文词条 rc=1；`OverviewLocalizerTest` 21 例全绿（新增静态/动态/复杂 3 例）；
  checkstyle 0；八项门禁全绿。

**P3b（2026-11-27 已落地）**：删除中文键兼容分支与 `overview-dynamic-templates.txt`，
本地化只认语义键。过程中发现前置清单之外的**真漏洞**，一并修掉：

- **KPI 副标整体漏译（110 条 / 62 处 / 25 个 provider）**。`hint` 几乎都写成
  `rateHint(stats)` / `pendingHint(...)` 这类辅助方法，两个门禁都只看实参表达式，
  方法体里的 `return` 从未被扫：这些副标**既没有语义键、也没有中文键、动态模板表里也没有**，
  英文请求下 100% 露中文（抽查 `悬榜 {0} · 题金榜 {1}`、`今日无计划`、`还没有人开帖`
  在三份资源里全是 0 命中）。`overview_keys.collect()` 现在会跟随方法体，把每个
  `return` 分支都求出来；多于一支时判「同键多文案」，`StringBuilder` 与
  「三元两支都有中文」则直接报 `[scan]`——静默跳过这条口子从此堵死。
- **副标收敛成单一模板**：48 条空态文案（`还没有登记合同`、`没有压单`、`今日无计划`…）
  按既有规则移出 `hint`，改为 `builder.note("<kpi>-empty", …)`；并列计数统一成
  一个 `·` 串联的模板（`卡住 {0} · 近七日作废 {1}`），不再按状态分叉。
  这条是「删键」的硬前提：一个语义键只能承载一个模板。
- **门禁合并**：`check_overview_messages.py` 的判据（中文原文必须有词条）失去对象，
  脚本降级为纯扫描库 `overview_scan.py`，交叉校验（旧口径扫得到的文案，语义键门禁
  也必须扫得到）并入 `check_overview_keys.py`；CI 只跑后者，并保留「label/note/dynamic
  任一为 0 即失败」的防空转守卫。
- **删键**：三份词条包各删 557 条中文原文字键（合计 1671 行），
  `overview-dynamic-templates.txt` 删除，`OverviewLocalizer` 去掉单参 `text(value, locale)`
  回退路径与动态模板注册表。语义键 **573 → 696 条**（门禁推导口径；三包各 697 行，
  多出的 1 条是静态扫描拿不到的手工键 `chart.channel-fail.category.0`），三包齐备、`en_US` 无中文。
- **英文译文**：新增的 hint/note 中文既没有中文键、也不在旧译文表里，
  统一在 `gen_overview_keys.MANUAL_EN` 里给出 113 条对照（`·` 译作 ` - `，占位符不变）。
- **明确豁免**：SDK 自己的降级说明（`取数超时（>3000ms）`、`取数失败：任意异常`、
  `provider 返回空快照`）参数是任意异常消息、无法键化，与日志同一口径不做翻译
  （这几种今天本来也没有译文，不是回归）。
- **收尾复跑修掉的 16 处断言/文案**：空态迁 note 后旧断言仍读 `hint`（agent / archive /
  doc / music / message / mail / map / video / mes / pdm / pm / twin 共 12 个模块）；
  顺带修掉三处「0 也会写出来」的回归——`今日 +0`（agent / archive）、`停用 0 个` /
  `过期 0 条`（mail / map）、`超 24h 未动 0`（form）——一律改成「只在有值时给副标，
  全清状态进 note」。twin 的 `均已确认` 不再占副标（INFO 告警条已说清楚）。
- 验证：`check_overview_keys` 696 条三包齐备、未键化 0、同键多文案 0；`OverviewLocalizerTest`
  21 例（重写为全键化口径）；21 个受影响模块 `-am test` 全绿；`check_result_messages` /
  `check_overview_format` 不变；八项脚本门禁全绿。
- 负向验证 5 项（各破坏一个判据，均 rc=1 且报错精确，cp 回拷还原）：删 en 键 →
  `[en_US] 缺语义键`；en 值写中文 → `[en_US] 仍有中文`；新增一条全新 note → 三包`缺语义键`；
  改写既有文案未同步 → `与原文不一致`；白名单留失效项 → `[stale]`。

已盘清、无需再查的部分：`OverviewLocalizer.text(value, locale)` 的单参重载在 P3b 已删除
（全仓调用点只有 `OverviewController`，一直用带语义键的版本）；全部 note/alert 都已有业务
key，不存在位置键回退；3 条静态扫描拿不到的手工键（message 的
`chart.channel-fail.category.0`、`kpi.rate.hint`、`subtitle`）三包齐备。

### I18N-02 通知/异步内容补 `user.locale`

**问题**：消息、告警等异步链路没有请求上下文，`LocaleContextHolder` 不可用，模板渲染只能固定中文。

**存储**：复用 `sys_user_config` / `sys_tenant_config`，配置键统一为 `ui.locale`，值为 JSON
（`"en-US"` 或 `{"locale":"en-US"}` 均兼容），auth 只存取、不解释。

**方案**：分三阶段。

| 阶段 | 内容 | 验收口径 |
| --- | --- | --- |
| P1（本轮） | `UserLocaleResolver`：用户 `ui.locale` > 租户 `ui.locale` > 平台默认 `zh-CN`，标签归一为 `zh-CN` / `en-US`；新增内网批量解析端点（供 message 等消费） | 单用户/批量解析正确；未配置回落 `zh-CN`；非法值不让调用失败；auth 单测覆盖三级回退与 JSON 两种写法 |
| ~~P2~~ | ~~发送链路持久化接收者 locale：`SendMessageRequest` 支持显式覆盖，`MessageSendServiceImpl` 解析并按接收者分组~~ | **已落地（2026-11-28）** |
| ~~P3~~ | ~~`msg_template` 增加 locale 维度，按接收者语言选模板并分组发送（先 Email 试点）~~ | **已落地（2026-11-28）** |

**非目标**：不在 P1 改模板表结构，也不改现有发送行为。

**P1 已落地（2026-11-24）**：新增 `UserConfigKeys.UI_LOCALE`、`UserLocaleResolver`
（用户 > 租户 > `zh-CN`，兼容裸标签 / JSON 字符串 / `{"locale":...}`）、
内网端点 `POST /user/v1/internal/config/locale/batch-resolve`；单测覆盖三级回退、
两种 JSON 写法、非法值与缺上下文兜底。

**P2/P3 已落地（2026-11-28，一次做完）**

P2 单独上线没有可见效果（只落库语言、不选模板），分组代码会变成死代码，因此两阶段合并实现、
分开验收。

- **解析口径**：请求显式 `locale` > 用户 `ui.locale`（auth 已合并用户/租户/默认）> `zh-CN`。
  `AuthUserLocaleClient` 批量调 `POST /user/v1/internal/config/locale/batch-resolve`
  （按 `whale.message.locale.batch-size` 分批，默认 200），**任何失败折算成「未配置」**——
  语言是展示层旁路，不能像接收人组那样拒绝发送。
- **落库三处**：`msg_record.locale`（记录层展示语言）、`msg_delivery.locale`（该次投递语言）、
  `recipients_json[].locale`（异步重建用）。异步投递、补偿与重试只读落库值，不再回查 auth。
- **记录层语言规则**：显式 `locale` > 全体接收人语言一致时用该语言 > `zh-CN`。
  站内信收件箱读的是记录层标题/正文，单人通知因此天然本地化；多语言广播回落默认语言，
  各接收人仍按自己的语言收外部渠道消息（**已知边界**：INAPP 多语言广播无法用一条记录表达，
  若要逐人本地化需给投递记录加标题/正文快照，本轮不做）。
- **模板维度（V10）**：`msg_template.locale`（默认 `zh-CN`），唯一键从
  `(tenant_id, template_code)` 放宽为 `(tenant_id, template_code, locale)`；
  召回按「当前租户+目标语言 → 当前租户+zh-CN → 平台租户+目标语言 → 平台租户+zh-CN」
  四级回落（`MessageTemplateLookup`）。内置 `SYSTEM_NOTICE` 补了英文版（id 尾 002）。
- **去重口径**：显式标题/正文不被模板标题顶掉。做法是拿记录层字段与「记录语言模板」的渲染结果
  逐字比对，相等才算「由模板渲染」、才参与本地化——OA 审批通知这类自带标题的生产者不受影响。
- **规模**：新增 `MessageLocaleProperties`、`AuthUserLocaleClient`、`MessageLocaleResolver`、
  `MessageTemplateLookup`；发送内核按语言分组渲染（语言 → 渠道 → 接收人），同语言共用一次召回；
  admin 模板页加语言列/表单/筛选，契约 `message-schema.d.ts` 手工同步（服务未起无法重生成）。

**验证**：message 模块 `-am test` 171 例全绿（新增 3 个组件测试 17 例、发送内核多语言 7 例、
模板语言 2 例）；
admin `tsc -b` 0 错、模板页 vitest 6 例全绿、eslint 0 警告；
`check_admin_language`/`check_app_language`/`check_result_messages`/`check_overview_keys`
与八项脚本门禁全 PASS。

**管理端落库（2026-11-24）**：admin 语言切换改为正式运营能力——
`LanguageSwitcher` 切换即调用 `PUT /auth/v1/user-config` 写入 `ui.locale`；
登录后 `LocalePreferenceSync` 读取服务端值纠正当地语言（服务端优先），
服务端尚未配置且本地有显式选择时上提一次，避免把默认中文固化成偏好。
localStorage 只负责首屏快速渲染，写入失败不阻断切换。验收：切换后 `sys_user_config`
出现 `ui.locale`；换浏览器登录后语言跟随服务端值；6 例单测覆盖写入/失败吞掉/归一化/同步分支。

**铺开到基座与邮箱（2026-11-28）**：把闭环下沉共享包——
`createLocalePreference(useI18n, gateway)` 返回 `{ LocalePreferenceSync, persistLocale }`，
`ui.locale` 键、归一化、失败语义只此一份；HTTP 由应用以 `list/save` 网关注入（各应用
前缀与 token 来源不同，包内直连会绕过 401 续期）。基座 `whale-platform` 与 `whale-service-mail`
各接一份，admin 改为同一实现（删掉自建的 `localePreference.ts` / `LocalePreferenceSync.tsx`）。
**其余 23 个 2D 子应用不接**：它们渲染在基座 `Content` 区，头顶始终是基座 Header，
用户在基座切一次语言即广播给全部子应用，偏好是同一份 `ui.locale` + 同一个
`whale-admin-lang` 键，逐应用复制只会得到 23 份重复请求。

**真机联调（2026-11-28，用后即停）**：发现并修复一个静默失败——`/auth/v1/user-config` 的
`ConfigKeyValidator#requireValidValue` 强制「配置值必须是合法 JSON」，而前端写的是裸 `en-US`，
被 400 拒掉后又被 `persistLocale` 按设计吞掉，**界面切了语言、服务端没记、换设备回默认**
（admin 自 2026-11-24 起的落库其实一直没生效）。共享包新增 `encodeLocale`（`JSON.stringify`）
与 `decodeLocale`（JSON 字符串 / JSON 对象 / 旧裸标签三形态兼容，与 auth `UserLocaleResolverImpl`
同口径），写入按 JSON、读取走解码。联调证据：登录后 `GET` 为空 → `PUT {"configValue":"\"en-US\""}`
成功 → 再 `GET` 读回 `"\"en-US\""` → `DELETE` 复原；直连服务需带网关注入的 `X-Tenant-Id`/`X-User-Id`。
环境侧另记录：本地 `bluewhale_auth` 库停在 V41，jar 补跑 V42 报 `Unknown column 'type'`（同一脚本
在新库直接执行成功，判定为库/驱动历史状态，未深挖，用关 Flyway 的旧库完成验证，事后已复原）。验收：共享包 12 例、
基座 3 例 + 布局 2 例、mail 3 例 + 布局 4 例、admin 6 例全绿；`tsc -b`/`eslint`/`vite build`
rc=0；语言与八项脚本门禁全 PASS。

**全链路端到端（2026-11-28，直连服务补完后接着做）**：上一轮只证到「auth 8081 直连」，
缺网关与前端代理两跳，本轮补齐并跑通「浏览器 → vite(8001) → 网关(8080) → auth(8081) → MySQL」：

- 起法：`docker start bw-redis` + auth（`SERVER_PORT=8081`、关 Nacos/Flyway）+ 网关
  （`--spring.config.additional-location` 覆盖 `spring.cloud.nacos.*.enabled=false` 并声明
  `spring.cloud.discovery.client.simple.instances.whale-service-auth=http://127.0.0.1:8081`）
  + admin `vite --port 8001`。**不需要 Nacos**：网关 classpath 自带
  `gateway-routes-fallback.yaml` 冷备路由，`lb://` 由 simple discovery 解析。
- 结果：经网关登录 200 拿到令牌；`PUT` 裸 `en-US` 返回业务码 400（复现旧缺陷）、`PUT "en-US"` 成功、
  `GET` 读回 `"en-US"`；同样请求打 `http://127.0.0.1:8001/auth/v1/user-config` 走 vite 代理结果一致。
- 再用共享包 **dist 的真实 `encodeLocale`/`decodeLocale`** 跑一条临时 vitest：登录 → 读 → 解码 →
  编码 → 写 → 读 → 解码，覆盖 JSON 串 / JSON 对象 / 非法值三形态，全绿（临时文件验后删除，
  常驻单测仍是纯前端桩，不依赖外部服务）。
- 顺带加固：`persistLocale` 的 catch 不再完全静默，留一条 `console.warn`——写入被后端拒掉
  在界面上看不出来，正是这次藏了三周的原因（用例断言 warn 被调用）。
- 环境复原：`ui.locale` 记录删除、`qa_admin` 口令哈希回拷原始值、容器/进程全停、
  `tmp/` 派生凭据与日志清空。

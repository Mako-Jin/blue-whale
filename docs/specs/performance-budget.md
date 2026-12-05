# 3D 城池性能预算（performance-budget）

> 状态：**P0.4 定稿（2026-12-05）**
> 上位决策：[ADR-004](../design/adr/ADR-004-3d-city-gameplay-scope.md)
> 机器可读口径：`whale-frontend/platform-apps/whale-world/src/world/performance-budget.json`
> 关联计划：[3D 城池可进入改造计划](../plans/2026-12-04-3d-capital-gameplay-upgrade.md)

## 1. 用途

把「多快算合格」固化成可执行数值：城池回归看 `gate` 档，产品验收看 `product` 档；
内景、GLB 体积、进殿耗时与首屏可交互各自单列。**预算值只在本文与 JSON 中维护，
代码与 e2e 不允许再写死数字。**

## 2. 两档参考环境

| 档位 | 用途 | 机器 | 视口 | 画质 |
|---|---|---|---|---|
| `gate` | CI / 开发机回归门禁 | Intel HD Graphics 630（或同级集显） | 1440×900 | auto + autoTune |
| `product` | 桌面产品验收 | 近三年独显 / 集显 | 1920×1080 | medium + autoTune |

`gate` 档只回答「这轮改动有没有让当前机器变慢」，不代表产品达标；
`product` 档才是「用户拿到的 30 FPS」验收线，需在参考硬件上跑。

## 3. 预算表

### 3.1 城池

| 指标 | `gate` | `product` | 说明 |
|---|---|---|---|
| 常驻 draw call | ≤ 500 | ≤ 420 | 当前 HD 630 基线 461，门禁留 8% 余量；420 为 Phase 5 优化目标 |
| 三角面 | ≤ 600,000 | ≤ 600,000 | 当前基线 314,304，给资产膨胀留约 2 倍余量 |
| 静止 FPS | ≥ 14 | ≥ 30 | gate 对应当前 HD 630 实测 16.5；product 为 1080p 中档 |

### 3.2 内景与资产

| 指标 | 预算 | 断言方式 |
|---|---|---|
| 单座内景 draw call | ≤ 60 | `window.__bwwPerf().drawCalls`（进入内景后采样） |
| 单座内景三角面 | ≤ 150,000 | `window.__bwwPerf().triangles` |
| 进殿到可操作 | ≤ 800ms | 点击入口 → 内景可移动/可交互的时间差 |
| 单建筑 GLB | ≤ 400KB | Vitest 逐文件 + `check:assets` |
| 核心殿 GLB | ≤ 800KB | `assets.coreModels` 白名单 |
| 首屏可交互 | ≤ 2.5s（局域网） | 首屏资源就绪到可操控 |

当前 27 个 GLB：最大 `main-hall.glb` 354KB，其余均 ≤ 300KB；样板殿 L0 48.9KB，全部在预算内。

## 4. 指标定义与采样

- **draw call**：`renderer.info.render.calls`，单帧值；城池在出生点静置后采样。
- **三角面**：`renderer.info.render.triangles`，单帧值。
- **FPS**：帧间隔 EWMA 换算值（`fpsOf(frameStats)`），不是瞬时帧率。
- **autoTune**：必须保持开启，口径是「用户实际拿到的画质」；静置 26s 等降档收敛，
  连采 7 轮取中位数，避免 NPC 群聚/加载尾造成瞬时高值。
- **软渲染作废**：检测到 SwiftShader / llvmpipe / ANGLE-Google 时整份数据无效。
- **进殿到可操作**：从入口点击（或自动进门触发）到内景首次接受移动输入的时间差，
  不含网络请求；只算本地切换与首帧可交互。

## 5. 执行映射

| 预算项 | 执行位置 | 状态 |
|---|---|---|
| 城池 tri / DC / FPS（gate） | `e2e/tools/world-perf-gate.mjs` 读取预算 JSON，绝对阈值 + 基线×1.08 双层断言 | ✅ 已接线 |
| GLB 体积 | `performance-budget.test.ts`（CI 的 `pnpm turbo run test`）+ `check:assets` | ✅ 已接线 |
| 预算自洽性 | `performance-budget.test.ts`（阈值方向、档位关系、核心额度） | ✅ 已接线 |
| 内景 DC / tri | `__bwwPerf()` 探针；Phase 1 接入内景导航后补 e2e 断言 | ⏳ 探针就绪，待接线 |
| 进殿耗时 | 复用内景切换埋点；Phase 1 接内景时补 | ⏳ 待接线 |
| 首屏可交互 | `e2e/tools/world-first-screen.mjs` 输出对照；Phase 5 接阈值 | ⏳ 脚本已有 |
| 产品档 1080p / 30 FPS | 参考硬件人工验收 + Phase 6 回归 | ⏳ 需参考硬件 |

## 6. 变更与豁免

1. 调整任一阈值必须同 PR 修改本文件与 `performance-budget.json`，并在描述里给出实测依据。
2. `gate` 档放宽需说明机器/驱动变化；`product` 档放宽需 ADR-004 重审。
3. 临时豁免只允许单次 PR 标注「性能豁免 + 原因 + 到期阶段」，不得改预算文件绕过。
4. 预算复审点：Phase 5 优化完成、参考硬件更换、资产批量换模后。

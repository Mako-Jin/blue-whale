# 3D 资产规范（asset-spec）

> 状态：**P0.5 定稿（2026-12-05）**
> 上位决策：[ADR-004](../design/adr/ADR-004-3d-city-gameplay-scope.md)
> 机器可读清单：`whale-frontend/platform-apps/whale-world/src/world/asset-manifests/*.json`
> 校验器：`asset-manifest.ts` + `asset-manifest.test.ts`（CI 随 `pnpm turbo run test` 执行）

## 1. 适用范围

本文约束所有进入 `whale-world/public/assets/models/` 的静态 GLB：皇城殿宇、内城坊宅、
外城场馆与附属构件。角色、粒子、程序化几何不在本文范围。

存量 24 个 GLB 按 `legacy: true` 逐步改造；**新建与重建资产必须从第一版起满足本文**。

## 2. 硬规则

| 项 | 规则 |
|---|---|
| 单位 | **1 unit = 1 m**，导出时应用全部变换，禁止靠节点 scale 补尺寸 |
| 轴向 | **+Y 向上**，建筑正面朝 **+Z**（南）；例外需在清单 `notes` 说明 |
| 原点 | 占地中心为原点，**地面 y=0**；不得把原点放在屋檐或几何中心 |
| UV | **1 UV 单位 = 1 m**；立面 texel density ≥ 256 px/m，陈设 ≥ 128 px/m |
| 材质 | 新资产命名 `mat-<nodeKey>-<part>`，part 见 §4；单 GLB ≤ 8 个材质 |
| 贴图 | ≤ 2048²、2 的幂、优先 WebP/PNG；无贴图材质须写纯色/参数化 |
| LOD | S/A 三级（L0/L1/L2），B/C 两级（L0/L1），D 一级；L1 ≤ L0 的 50%，L2 ≤ 20% |
| 碰撞 | 二选一：`procedural`（代码按占地生成）或 `embedded`（`COL_` 前缀节点） |
| 导出 | GLB 2.0；不含相机、灯光、动画轨道；未启用 Draco 时不得使用 Draco 压缩 |
| 体积 | 单资产 ≤ 400KB，核心殿 ≤ 800KB（见 [performance-budget.md](performance-budget.md)） |

## 3. 命名

| 对象 | 规则 | 示例 |
|---|---|---|
| 文件 | `<nodeKey>.glb` / `<nodeKey>-lod1.glb` / `<nodeKey>-lod2.glb` | `shushu-hall-lod1.glb` |
| 网格 | `SM_<nodeKey>_<part>` | `SM_shushu-hall_roof` |
| 材质 | `mat-<nodeKey>-<part>` | `mat-shushu-hall-roof` |
| 碰撞节点 | `COL_<nodeKey>_<part>` | `COL_shushu-hall_body` |
| 贴图 | `T_<nodeKey>_<part>_<albedo\|normal\|orm>` | `T_shushu-hall_wall_albedo` |

`nodeKey` 必须与 [city-zoning.md](city-zoning.md) 和 `city-layout.json` 一致。

## 4. 材质部件枚举

`wall` / `roof` / `wood` / `metal` / `stone` / `cloth` / `glass` / `water` /
`emissive` / `trim`。

- 材质命名后缀必须与 `part` 一致；`other` 只允许 legacy 资产使用。
- 同一 GLB 内材质名唯一；禁止 `Material.001` 这类 Blender 自动名。
- 自发光只用于灯笼、窗纸等小面积；不得整面墙使用 `emissive`。

## 5. LOD 要求

| 分级 | 层级 | 三角面约束 | 说明 |
|---|---|---|---|
| S / A | L0 + L1 + L2 | L1 ≤ 50% L0，L2 ≤ 20% L0 | 皇城九殿与重点建筑 |
| B / C | L0 + L1 | L1 ≤ 50% L0 | 十二坊与外城场馆 |
| D | L0 | — | 典籍阁、玉衡阁、城门楼等地标 |

LOD 必须保持占地、入口位置与主轮廓一致；切换距离由代码统一管理，不写进资产名。

## 6. 碰撞

| 模式 | 适用 | 要求 |
|---|---|---|
| `procedural` | 常规殿宇、坊宅（默认） | 清单给出 `footprintM.width/depth` 与 `heightM`，入口 `passableEntrance: true`；碰撞体由 `collision.ts` 生成 |
| `embedded` | 异形、多层、可穿行平台 | GLB 内提供 `COL_` 前缀节点；清单列出 `collisionNodes`，不得把装饰件当碰撞 |

碰撞占地以「人可走到的边界」为准，不含屋檐、旗杆、台阶外沿的视觉外扩；
入口必须留出与内景 `entrance` 一致的可通行缺口。

## 7. 资产清单（manifest）

每个 GLB 必须配 `src/world/asset-manifests/<nodeKey>.json`，字段：

```json
{
  "schemaVersion": 1,
  "nodeKey": "shushu-hall",
  "zone": "royal",
  "grade": "S",
  "legacy": false,
  "source": { "tool": "Blender 4.x", "file": "shushu-hall.glb", "license": "internal" },
  "units": { "scale": 1, "up": "+Y", "origin": "footprint-center", "groundAtY": 0 },
  "uv": { "perMeter": true, "texelDensityPxPerM": 256 },
  "materials": [{ "name": "mat-shushu-hall-roof", "part": "roof", "textureMaxPx": 1024 }],
  "lods": [
    { "level": 0, "file": "shushu-hall.glb", "triangles": 12000 },
    { "level": 1, "file": "shushu-hall-lod1.glb", "triangles": 6000 },
    { "level": 2, "file": "shushu-hall-lod2.glb", "triangles": 2400 }
  ],
  "collision": {
    "mode": "procedural",
    "footprintM": { "width": 16, "depth": 13 },
    "heightM": 10,
    "passableEntrance": true
  }
}
```

清单不是说明书，而是**验收数据**：测试会核对其 LOD 文件存在、体积达标、
材质名与 GLB 实际一致、三角面数与 GLB 实际一致。

## 8. 存量资产（legacy）

存量资产允许 `legacy: true`，豁免材质命名与 LOD 数量要求，但必须：

1. 在 `notes` 写明豁免原因与计划改造阶段；
2. 仍满足单位、UV、碰撞、体积与清单对账；
3. 重建该建筑时删除 `legacy` 并按本文全量整改。

## 9. 入库检查清单

- [ ] GLB 2.0、+Y 向上、变换已应用、原点在占地中心、地面 y=0
- [ ] 1 UV = 1m，texel density 达标
- [ ] 材质/网格/贴图命名符合 §3–§4
- [ ] 按分级提供 LOD，且面数递减
- [ ] 碰撞模式与占地/入口正确
- [ ] 体积在 [performance-budget.md](performance-budget.md) 预算内
- [ ] `asset-manifests/<nodeKey>.json` 与实物一致，测试通过

## 10. 执行映射

| 检查项 | 执行位置 | 状态 |
|---|---|---|
| 清单字段、单位、UV、材质、LOD、碰撞自洽 | `asset-manifest.ts` + `asset-manifest.test.ts` | ✅ |
| 清单 ↔ GLB 对账（材质、三角面、体积） | `asset-manifest.test.ts` 解析 GLB JSON chunk | ✅ |
| GLB 体积上限 | `performance-budget.test.ts` + `check:assets` | ✅ |
| 1 UV = 1m / texel density | Blender 模板与人工验收；GLB 无统一 UV 语义，暂不自动断言 | ⏳ 人工 |
| 碰撞与占地一致 | 清单对账 + 内景走查 | ⏳ Phase 1 联调 |

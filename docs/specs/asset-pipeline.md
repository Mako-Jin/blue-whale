# 资产生产流水线（asset-pipeline）

> 状态：**P0.6 已完成（2026-12-06）**：`dianji-pavilion` 样板殿已生成，
> 清单、体积、LOD 比例与预览图均通过验收。
> 上位规范：[asset-spec.md](asset-spec.md)、[performance-budget.md](performance-budget.md)
> 模板脚本：`whale-frontend/platform-apps/whale-world/scripts/blender/bluewhale_asset_template.py`

## 1. 目标

把「一座建筑从参数到入库」固定成五步，任何新资产都按同一路径走：

```
参数化模板生成 L0/L1/L2 → 资产清单 → 自动门禁 → 人工验收 → 入库并接入 city-layout
```

P0.6 的验收物是一座样板殿：`dianji-pavilion`（皇城典籍阁，D 级地标）。
选择 D 级是为了先跑通流水线；模板本身支持 S/A/B/C 的 LOD 与材质规范。

## 2. 前置条件

- Blender 4.x/5.x（无头模式即可）；本机使用 `D:\blender\blender.exe`（Blender 5.2.2 LTS），
  不写 C 盘、不入库。
- Node/pnpm 前端依赖已安装。
- Blender 运行时的 `TEMP`/`TMP` 与 `BLENDER_USER_CONFIG` 已指向 `f:\blue-whale\.toolchains`。

## 3. 生成样板殿

```powershell
# 在仓库根目录执行
& "D:\blender\blender.exe" -b --factory-startup `
  -P whale-frontend/platform-apps/whale-world/scripts/blender/bluewhale_asset_template.py -- `
  --node-key dianji-pavilion --width 12 --depth 9 --height 6 `
  --output-dir whale-frontend/platform-apps/whale-world/public/assets/models `
  --preview docs/assets/dianji-pavilion-preview.png
```

输出：

- `dianji-pavilion.glb`（L0，520 三角面，48.9KB）
- `dianji-pavilion-lod1.glb`（L1，172 三角面，20.5KB）
- `dianji-pavilion-lod2.glb`（L2，68 三角面，9.6KB）
- `docs/assets/dianji-pavilion-preview.png`（Workbench 预览）
- stdout 一行 `ASSET-TEMPLATE-SUMMARY {...}`，含占地、总高与各 LOD 三角面。

模板行为：

- 按米建模，1 unit = 1m；Blender 内 Z 向上、正面 -Y，导出后 +Y 向上、正面 +Z。
- 原点在占地中心、地面 z=0，导出时应用缩放。
- 材质命名 `mat-<nodeKey>-<part>`；网格 `SM_<nodeKey>_<part>`。
- L0 含檐柱、斗拱、门框；L1 四角柱；L2 墙体 + 屋顶；三角面依次递减。
- 屋顶为四坡顶近似（矩形檐口 + 正脊），可按建筑类型替换为庑殿/歇山。

## 3.1 无 Blender 环境下的道具降面（tree.glb）

建筑走上面这套 Blender 模板；但**实例化道具**（树、灯）在装配机上是纯几何，且这台
开发机当前没有 Blender（`D:\blender` 已不在），所以 `tree.glb` 的降面由
`whale-frontend/platform-apps/whale-world/tools/build_tree_prop.py` 完成——纯标准库、
自带 glTF 2.0 二进制写出，不依赖 Blender / numpy：

```powershell
cd whale-frontend/platform-apps/whale-world
python tools/build_tree_prop.py --dry-run          # 只打面数
python tools/build_tree_prop.py                    # 就地重写 public/assets/models/tree.glb
python tools/build_tree_prop.py --crown-sub 1,0,0  # 调参：三团冠各自的细分级别
```

- 外形参数是从原资产顶点上**量出来**再写进脚本常量的（3 团冠的中心/半径来自 k-means，
  树干 5 环锥度来自逐环半径），不是拍脑袋；材质表 `["trunk","leaf"]` 原样照抄——
  前端换装按**材质名**分组，名字变了只会静默不换。
- 降面口径：429 → 272 面/株（冠 334→240、干 56→32、埋在冠下的 3 根枝桩 39→0）。
  0 级细分能到 92 面（−172k），但近景实拍已见棱，不值当——依据见
  `docs/devlog/2026-12-09.md`。
- 为什么不能只靠体积门禁：11.8KB 的体积一路放行，620 株 × 429 面却是 266k 三角面。
  面数现在由 `assets.props.tree` 三条上限 + `prop-asset-budget.test.ts` 把关。

将来若重新拿到 Blender，可直接改 `tools/blender/build_props.py` 的
`blobs = [...]`（把主团 `subdivisions` 从 2 调到 1、去掉枝桩、树干环数降到 3）重导出，
再把本脚本当对照口径；两条路径的几何参数是同一套。

## 4. 写资产清单

按 `ASSET-TEMPLATE-SUMMARY` 新建
`whale-frontend/platform-apps/whale-world/src/world/asset-manifests/dianji-pavilion.json`：

- `source.tool`、`source.file`、`source.license` 必填；
- `materials` 列出模板生成的 5 个材质（stone/wall/wood/roof/trim）；
- `lods` 填三级文件与三角面；
- `collision.mode = procedural`，`footprintM` 取生成参数，`heightM` 取 summary 总高，
  `passableEntrance: true`；
- 非 legacy 资产不要写 `legacy` / `notes` 豁免。

## 5. 自动门禁

```powershell
pnpm --filter whale-world check:assets          # GLB 体积
pnpm --filter whale-world test -- asset-manifest # 清单 ↔ GLB 对账（也可跑全量）
pnpm --filter whale-world exec tsc -b
pnpm --filter whale-world lint
```

清单测试会解析 GLB JSON chunk，核对材质名、三角面、体积与文件存在性；
命名、单位、UV、LOD、碰撞不合规则直接失败。

## 6. AI 装饰件规则

- **允许**：纹样贴图、灯笼/旗幡/盆栽/货箱等非承重装饰件、宣传插画。
- **禁止**：核心殿宇主体、结构构件、承载碰撞的几何。
- AI 产物必须：人工验收风格与尺度、登记来源与许可证、尺寸/命名符合 asset-spec；
  必要时用 Blender 重拓扑并纳入同一清单。
- 装饰件不单独占 LOD 文件，随建筑 L0/L1 合并导出。

## 7. 人工验收清单（样板殿）

- [ ] 与 `city-layout.json` 的占地、朝向一致，站在殿前不悬空、不埋地
- [ ] 门洞可通行，入口与内景 `entrance` 对齐
- [ ] 1 unit = 1m：门高约 2.4–3m、檐柱直径约 0.5–0.6m
- [ ] 材质命名与清单一致，无 `Material.001`
- [ ] L0/L1/L2 轮廓一致、面数递减；L2 远景不塌形
- [ ] 碰撞占地不包含屋檐外扩，入口留缺口
- [ ] 体积与三角面在 [performance-budget.md](performance-budget.md) 内
- [ ] 进游戏实拍：晴天/黄昏各一张，确认无穿帮、无漏面
- [ ] `asset-manifest.test.ts` 与 `check:assets` 全绿

## 8. 完成判定

P0.6 已完成（2026-12-06）：

1. ✅ 上述命令生成三个 GLB；
2. ✅ `dianji-pavilion.json` 通过清单对账（材质、三角面、体积）；
3. ✅ LOD 比例满足 L1 ≤ 50%、L2 ≤ 20%，且面数递减；
4. ✅ 人工验收：L0 预览图 [dianji-pavilion-preview.png](../assets/dianji-pavilion-preview.png)
   无漏面、无悬空，台基/墙体/檐柱/门洞/屋顶完整；
5. ✅ `check:assets` 与 `asset-manifest.test.ts` 全绿。

游戏内实拍在 Phase 1 把 `dianji-pavilion` 接入 `city-layout` 后补；不影响 P0.6
「资产生产管线」的完成判定。

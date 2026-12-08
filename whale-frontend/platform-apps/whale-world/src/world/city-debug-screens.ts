/**
 * 屏风页与屏上内容调试探针（P5.2 第三十九片，自 `city.ts` 抽出，纳入类型检查）。
 *
 * <p>十支探针分两类，都在 `?debug=1` 下才挂：</p>
 * <ul>
 *   <li><b>屏风页</b>（`__bwwScreenPage` / `Open` / `Exit` / `FadeOff` / `Solid` / `Solo` /
 *       `Mock`）：读业务页状态、进出屏风、关掉距离收放、只留一面屏风拍特写。所有单殿
 *       e2e 与截图脚本都靠这一组，**不带 id 时落到户部**是 S4 时代留下的历史默认值；</li>
 *   <li><b>屏上内容</b>（`__bwwStageScreen` / `MapGround` / `Orrery`）：影戏幕布、地面舆图、
 *       浑天仪。它们都是"画在 3D 里的画布"，e2e 无法"看"，只能读帧计数 / 模式 / 亮度
 *       标准差，所以探针必须把**世界坐标**带出去，否则脚本以为它们铺在皇城正中。</li>
 * </ul>
 *
 * <p><b>舆图那一条踩过坑</b>：mesh 自己被摆平（`rotation.x = -90°`），位置留在父组上；
 * 直接读 `mesh.position` 永远是 `(0,0,0)`。所以这里一律用 `getWorldPosition()`——
 * 用例里专门把网格塞进有偏移的父组来钉这一点。</p>
 *
 * <p><b>不改口径</b>：函数名、参数、返回字段与搬出前逐字一致。</p>
 */

import * as THREE from 'three';
import type { ScreenLayerHandle } from './screen';
import type { ScreenPageHandle } from './screenpage';
import type { StageScreenHandle } from './stagescreen';
import type { MapGroundHandle } from './mapground';
import type { OrreryHandle } from './orrery';
import type { ProbeTarget } from './city-debug-render';

export interface ScreenProbeDeps {
  /** 屏风 id → 业务页句柄（`cityScreens.pageOf`；不带 id 时落到户部） */
  pageOf: (id?: string) => ScreenPageHandle | null;
  /** 屏风层：进入 / 退出 / 收放开关 / 实体感计数 / 只留一面 */
  screens: ScreenLayerHandle;
  /** 影戏幕布句柄（还没建好时为 null） */
  stageScreen: () => StageScreenHandle | null;
  /** 地面舆图句柄（还没建好时为 null） */
  mapGround: () => MapGroundHandle | null;
  /** 浑天仪句柄（还没建好时为 null） */
  orrery: () => OrreryHandle | null;
}

export function installScreenProbes(target: ProbeTarget, deps: ScreenProbeDeps): string[] {
  const probes: Record<string, unknown> = {
    /* 屏风页状态（概览/标签/列表/详情）：不给 id 时落到户部，S4 的老脚本靠这个默认 */
    __bwwScreenPage: (id?: string) => deps.pageOf(id)?.probe() ?? null,
    __bwwScreenOpen: (id: string) => deps.screens.get(id)?.enter(),
    __bwwScreenExit: () => deps.screens.exit(),
    /* 关掉屏风距离/视线收放：单殿 e2e 加载后直接点屏风读内容，不先走位；
       收放会把 30m 外的屏风设成 pointer-events:none，点不动。收放本身由
       world-screen-fade.mjs 专门验收，这里只是给内容类用例一个开关。 */
    __bwwScreenFadeOff: () => deps.screens.setFadeEnabled(false),
    /* 屏风实体感计数（P9 问题④）：正反面切换与脚下接触阴影都不在 DOM 尺寸上，
       e2e 只能读计数——shadows 少于 screens 就是有屏风浮在地上。 */
    __bwwScreenSolid: () => deps.screens.stats(),
    /* 只留一面屏风（连它的亭子），用于给某座告示亭拍干净的特写 */
    __bwwScreenSolo: (id: string | null) => deps.screens.debugSolo(id),
    /* 注入演示数据：无后端/无权限时图表全是"无可比数据"，评审看不到真出图 */
    __bwwScreenMock: (id?: string) => deps.pageOf(id)?.mock(),
    /* 影戏院幕布：e2e 无法"看"，读帧计数（在涨=真的在放）、放映方式
       （video=VideoTexture / canvas=降级）与走远是否已停。 */
    __bwwStageScreen: () => {
      const stageScreen = deps.stageScreen();
      if (!stageScreen) {
        return null;
      }
      return {
        ...stageScreen.probe(),
        x: stageScreen.group.position.x,
        z: stageScreen.group.position.z,
      };
    },
    /* 舆图司地面舆图：读模式（live/empty/denied/error）、围栏与形状数、
       画布亮度标准差（纯纸底约 2~3，画了围栏明显更高）。 */
    __bwwMapGround: () => {
      const mapGround = deps.mapGround();
      if (!mapGround) {
        return null;
      }
      /* 世界坐标要从父组取：mesh 自己被摆平（rotation.x = -90°），位置留在组上；
         直接读 mesh.position 永远是 (0,0,0)，e2e 会以为舆图铺在皇城正中。 */
      const world = new THREE.Vector3();
      mapGround.mesh.getWorldPosition(world);
      return {
        ...mapGround.probe(),
        x: Number(world.x.toFixed(2)),
        z: Number(world.z.toFixed(2)),
      };
    },
    __bwwOrrery: () => deps.orrery()?.probe() ?? null,
  };

  for (const [name, probe] of Object.entries(probes)) {
    target[name] = probe;
  }
  return Object.keys(probes);
}

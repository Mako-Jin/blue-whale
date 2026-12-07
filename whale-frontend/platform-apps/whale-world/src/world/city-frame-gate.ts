/**
 * 主循环帧门控（P5.2 第 34 片，从 `city.ts` §15 内联判定抽出）。
 *
 * <p>主循环里原本散着 6 处同义判断：`!indoorSession.active()` 写了 5 遍（NPC、天气
 * 粒子、达成判定、声景、小鲸宝/传送门），`hallActive || screenBusy` 写了 3 遍（冻结
 * 速度、玩家步进、跟随相机）。这类重复判定的真实风险不是行数，而是**新增一个逐帧
 * 系统时漏掉守卫**——「NPC 走到厅的坐标上来」「小鲸宝从墙里游过去」都是这么来的，
 * 而漏掉之后只在殿内才看得见，靠肉眼回归很容易漏。</p>
 *
 * <p>这里把「谁冻结谁」收敛成一次计算，三组语义分开命名：</p>
 * <ul>
 *   <li>{@code overlayOwnsFrame}：屏风接管相机或数据厅激活 → 冻结玩家输入，跟随相机让位；</li>
 *   <li>{@code screenOwnsCamera}：只有屏风（过场/阅卷/输入框聚焦）需要每帧推相机；
 *       数据厅是固定机位，由进厅时的 snap 摆好后**不能**再被跟随逻辑拉回玩家身上；</li>
 *   <li>{@code cityRunning}：城市侧一切逐帧系统（NPC / 小鲸宝 / 传送门 / 声景 / 天气落点）。
 *       殿内只留玩家与那面屏风——厅在 z=600、y=400，城里的人和雨进来全是穿帮。</li>
 * </ul>
 */

export interface FrameGateInput {
  /** 已进殿（`indoorSession.active()`） */
  indoor: boolean;
  /** 屏风接管相机：过场中、屏风页打开或输入框聚焦 */
  screenBusy: boolean;
  /** 数据厅（y=400 展厅）激活 */
  hallActive: boolean;
}

export interface FrameGates {
  /** 屏风或数据厅占据画面：玩家速度清零，跟随相机让位 */
  overlayOwnsFrame: boolean;
  /** 由屏风每帧推进相机（数据厅为固定机位，不算） */
  screenOwnsCamera: boolean;
  /** 城市侧逐帧系统是否推进（殿内全停） */
  cityRunning: boolean;
  /** 城市侧几何是否需要提交（殿内与数据厅都在 y=400，整城不在画面里） */
  cityVisible: boolean;
}

/**
 * 计算本帧门控。
 *
 * @param input 屏风 / 数据厅 / 殿内状态
 * @returns 本帧门控
 */
export function frameGates(input: FrameGateInput): FrameGates {
  const { indoor, screenBusy, hallActive } = input;
  return {
    overlayOwnsFrame: screenBusy || hallActive,
    screenOwnsCamera: screenBusy && !hallActive,
    cityRunning: !indoor,
    /* 「停更」与「停画」是两件事：殿内城市侧不推进，但几何仍每帧提交，实测
       tri 753k→847k、DC 614→1001（集显 30→18.6fps）。剔除动作见 city-render-scope.ts。 */
    cityVisible: !(indoor || hallActive),
  };
}

/**
 * 城市侧渲染剔除（P5.2 第 35 片）。
 *
 * <p>「殿内停更」只停了<b>更新</b>，没停<b>提交</b>：厅悬在城池上空 400 米，站在殿里
 * 视角朝内时整座城根本不在画面上，可 GPU 每帧照旧提交全城几何——实测入殿后
 * tri 753k→847k、DC 614→1001、fps 30→18.6（集显，采样见 devlog）。多出来的部分是
 * 殿内叠加的全城静态件与城外点缀，一件都看不见，却全要过顶点与批次。</p>
 *
 * <p>这里按<b>名单</b>把城市侧顶层容器整体隐去，不做逐 mesh 的视锥判断：</p>
 * <ul>
 *   <li>名字是唯一契约：容器在创建处命名（`static-city` / `static-palace` / …），
 *       名单集中在本文件，加新城市容器时只改一处；</li>
 *   <li>门外庭院（铺地、廊庑、Canvas 幕）在 `bww-interior` 组内，与城池无关，
 *       所以隐去城市侧不会让门洞露出空场；</li>
 *   <li>其他玩家（`bww-peer`）是进出场动态创建的，因此每次隐藏都重新解析一遍，
 *       殿内中途加入的人也会被扫到。</li>
 * </ul>
 *
 * <p><b>为什么不用相机 layers</b>：layers 只挡直接取景，阴影贴图仍由灯光相机渲染，
 * 城市侧几何照样走一遍 shadow pass；而 `visible=false` 连阴影一起省掉，这也是殿内
 * 唯一能省到「集显可跑」的地方。</p>
 */

/** 可显隐的容器（只要有 visible 布尔，不绑 three 类型，便于替身测试） */
export interface RenderScopeTarget {
  /** 容器名（调试与报告用；同名多实例合法，如 `bww-peer`） */
  readonly name: string;
  visible: boolean;
}

/**
 * 城市侧顶层容器名单。
 *
 * <p>**只收「没有第二个系统动 visible」的容器**：`bww-lamps`（夜灯随夜色自渐隐）与
 * `bww-whale`（进出殿由 indoorSession 显隐）都不在名单里——出殿时把它们恢复成
 * 「进殿前」的状态，会踩到「殿内过了一夜、出殿灯却亮着」这类过期回写。它们在殿内的
 * 开销也只有个位数 DC，不值得为它引入一份需要跟其它系统对表的隐去状态。</p>
 */
export const CITY_SIDE_NAMES: readonly string[] = [
  /* 地形 760×760（顶点色地形）与主河/支流：殿内不可见，却要光栅化整片 */
  'city-ground',
  'city-water',
  /* 城墙与城门、皇城/内城/外城建筑、城外点缀：城池本体，站在 y=400 的厅里全在脚下 */
  'static-city',
  'static-palace',
  'static-district',
  'static-outer-decor',
  /* 城中演员：NPC 与其它玩家（peer 是动态创建的，resolve 每次重解析） */
  'bww-npcs',
  'bww-peer',
  /* 城内看点：戏台、观星浑仪、皮影、灯会与城门灯辉 */
  'stage-show',
  'guanxing-orrery',
  'shadow-play-dynamic',
  'lantern-fair-glow',
  'outer-gate-lamps-glow',
  'observatory-dynamic',
];

export interface CityRenderScopeOptions {
  /**
   * 解析当前需要剔除的城市侧容器。
   *
   * <p>每次隐藏都会调用（而不是启动时缓存一次）：其他玩家是随进出场动态创建 /
   * 回收的，缓存下来的旧引用会漏掉新人、也可能把已销毁的对象当作还在场景里。</p>
   */
  resolve: () => readonly RenderScopeTarget[];
}

export interface CityRenderScopeReport {
  /** 当前被本模块隐去的容器个数 */
  hidden: number;
  /** 其中「隐去前可见」的个数：出殿会还它可见，其余保持原样 */
  willRestore: number;
  /** 参与剔除的容器名（去重，按首次解析顺序） */
  names: string[];
}

export interface CityRenderScope {
  /**
   * 按本帧是否该绘制城市侧来同步显隐。
   *
   * <p>幂等：状态没变时只做一次「扫漏」（殿内新加入的其他玩家），不重写已隐对象。</p>
   */
  apply(cityVisible: boolean): void;
  /** 调试 / 单测读取 */
  report(): CityRenderScopeReport;
}

/**
 * 创建城市侧渲染剔除。
 *
 * <p>恢复只回到「隐去前的可见状态」：低画质档或调试探针本来就隐着的对象，
 * 出殿后依然隐着——否则会凭空把一处被关掉的点缀重新打开。</p>
 */
export function createCityRenderScope(options: CityRenderScopeOptions): CityRenderScope {
  /** 隐去前的可见状态；key 用对象身份，`bww-peer` 同名多实例才不会被互相覆盖 */
  const saved = new Map<RenderScopeTarget, boolean>();
  let hidden = false;

  const hide = (): void => {
    for (const target of options.resolve()) {
      if (!saved.has(target)) {
        saved.set(target, target.visible);
      }
      target.visible = false;
    }
  };

  const restore = (): void => {
    for (const [target, wasVisible] of saved) {
      if (wasVisible) {
        target.visible = true;
      }
    }
    saved.clear();
  };

  return {
    apply(cityVisible) {
      const wantHidden = !cityVisible;
      if (wantHidden === hidden) {
        if (wantHidden) hide();
        return;
      }
      hidden = wantHidden;
      if (wantHidden) hide();
      else restore();
    },
    report() {
      const names: string[] = [];
      let willRestore = 0;
      for (const [target, wasVisible] of saved) {
        if (wasVisible) willRestore += 1;
        if (!names.includes(target.name)) names.push(target.name);
      }
      return { hidden: saved.size, willRestore, names };
    },
  };
}

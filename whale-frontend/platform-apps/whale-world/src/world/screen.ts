/**
 * 屏风系统 —— 3D 城里的"真界面"。
 *
 * <p>城里有 31 座殿坊，每座都要能看数、能翻页、能筛选。做法不是把 2D 后台搬进
 * iframe（history 会打架、两套渲染树同时活着），而是<b>把界面本身放进 3D 空间</b>：
 * 一面立在殿前的屏风，屏风后面是真实 DOM。</p>
 *
 * <p>三层渲染，共用一台相机：</p>
 * <pre>
 *   WebGL 主画布  城池 / 建筑 / 地形 / 光效        —— 世界是真的
 *   CSS3D 层      屏风 / 卷轴 / 书案，挂真实 DOM   —— 界面是真的（输入法/滚动全原生）
 *   遮挡遮罩层    只画"会挡住屏风"的实体           —— 让柱子能切掉屏风（S0 T0.3）
 * </pre>
 *
 * <p>为什么屏风不做成贴图：贴图方案里文字是像素，缩放就糊，输入框是假的，
 * 表格不能滚。而 DOM 方案里字是矢量的、输入框是真输入框、滚动是真滚动，
 * 代价只有两条（下面各写一处）：IME 候选框定位、DOM 每帧重合成。</p>
 *
 * <p><b>尺寸约定</b>：屏风 element 一律按 {@link PX_PER_UNIT} px = 1 世界单位
 * 写内联宽高，再整体 scale 到世界尺寸。这样屏风里的字号是"物理字号"，
 * 相机推近时会像真实物件一样变大，而不是被浏览器按视口重新排版。</p>
 */

import * as THREE from 'three';
import { CSS3DObject, CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js';
import { createScreenHalls, HALL_BASE_W, HALL_BEAM_BOTTOM } from './screen-hall';

/**
 * 每世界单位对应的屏风像素数。
 *
 * <p>200 是折中：100 时汉字在 3 米外开始糊，400 时一块大屏要 2000×1240 px，
 * 中低端机上光栅化代价明显。200 下大屏 1000×620，1080p 里占屏约 60%，
 * 文字仍是锐的。</p>
 */
const PX_PER_UNIT = 200;

/** 遮挡层编号。main 场景在 0，遮挡实体额外 enable 这一层 */
export const OCCLUDER_LAYER = 1;

/** 屏风三档规格（世界单位：宽 × 高） */
export const SCREEN_SIZES = {
  /** 小屏：告示、指标卡、单条提示 */
  small: { w: 2.2, h: 1.4 },
  /** 中屏：列表、KPI 看板、殿前总览（默认） */
  medium: { w: 3.4, h: 2.1 },
  /** 大屏：表单、详情、多列数据 */
  large: { w: 5.0, h: 3.1 },
} as const;

export type ScreenSize = keyof typeof SCREEN_SIZES;

/** 状态灯色（与后端服务健康度映射） */
export type ScreenTone = 'good' | 'warn' | 'bad' | 'idle';

/** 一面屏风的规格 */
export interface ScreenSpec {
  /** 唯一标识，同时作为 DOM 的 data-screen-id */
  id: string;
  /** 屏风中心的世界坐标 */
  position: [number, number, number];
  /**
   * 屏风面向的方位角（弧度）：0 表示法线朝 +Z，即站在 +Z 侧正对着看它。
   * 通常取"从殿中心指向城外"的方向，让玩家走近时正面看到。
   */
  facing?: number;
  size?: ScreenSize;
  title?: string;
  subtitle?: string;
  /** 题头右侧状态灯，默认 idle */
  tone?: ScreenTone;
  /** 是否允许进入（默认 true）。false 时只可远观，用于未接入的业务 */
  enterable?: boolean;
  /** 进入前校验：返回 false 则不进入（例如无权限） */
  canEnter?: () => boolean;
  /** 进入时相机到屏风的距离（米）。缺省按尺寸算到"占屏 82%" */
  enterDistance?: number;
  /** 内容挂载：拿到内容区元素，返回清理函数 */
  mount?: (body: HTMLElement) => void | (() => void);
  /**
   * 内容区文案重绘：语言切换时调用一次（业务页由 screenpage 自己重绘，不用它）。
   *
   * <p>只给"正文是静态说明文字"的屏风（如入城须知）用——这类屏风没有数据层，
   * 关掉重开才能换语言，等于让玩家重走一遍。</p>
   */
  relabelBody?: (body: HTMLElement) => void;
}

/** 业务层拿到的屏风句柄 */
export interface ScreenHandle {
  id: string;
  /** 屏风根元素（3D 中的那块面） */
  el: HTMLElement;
  /** 内容区元素 */
  body: HTMLElement;
  setTitle: (title: string, subtitle?: string) => void;
  setTone: (tone: ScreenTone) => void;
  setEnterable: (on: boolean) => void;
  /** 进入这面屏风（等价于玩家点它） */
  enter: () => void;
  /** 退出到城中 */
  exit: () => void;
  /** 搬到新世界坐标（进出殿时用：同一面屏风换个立处，内容与鉴权不变） */
  move: (position: [number, number, number], facing?: number) => void;
  /** 当前世界坐标（进出殿前记录原位，退出时搬回） */
  center: () => { x: number; y: number; z: number };
  /** 当前朝向（弧度） */
  facing: () => number;
  isEngaged: () => boolean;
  destroy: () => void;
}

export interface ScreenLayerOptions {
  /** canvas 容器（#bww-scene），用来插 CSS3D 与遮挡画布 */
  host: HTMLElement;
  /** CSS3D 容器（#bww-css3d） */
  css3dRoot: HTMLElement;
  /** 遮挡画布容器（#bww-occluder） */
  occluderRoot: HTMLElement;
  /** 相机（与主场景共用） */
  camera: THREE.PerspectiveCamera;
  /** 主场景（遮挡 pass 要重画它） */
  scene: THREE.Scene;
  /** 进入/退出过渡完成回调，null 表示回到城中 */
  onEngagedChange?: (id: string | null) => void;
  /**
   * 取"跟随相机"的目标位姿：退出屏风时插值回这里。
   * 由 city.ts 提供——它才知道玩家在哪、镜头该给什么角度。
   */
  getFollowPose: () => { position: THREE.Vector3; target: THREE.Vector3 };
  /** 屏风内容滚动/输入时回调，供主循环暂停行走 */
  onDomFocus?: (focused: boolean) => void;
  /**
   * 题头文案解析：把 spec 里的原文按当前语言渲染。
   *
   * <p>屏风题头是 `殿名 · 页名` 的拼接串，语言切换后必须整块重绘。
   * 这里只给"原文进、译文出"的纯函数，屏风层不认识 i18n，也不持有原文副本之外的状态。</p>
   */
  resolveLabel?: (text: string) => string;
  /**
   * 视线遮挡判断：从相机到屏风中心是否被城墙/建筑截断。
   *
   * <p>CSS3D 元素不参与深度测试，隔着墙也会画在最上层。这里用碰撞盒做一次
   * 2D 线段判断，把"穿墙的屏风"收掉。不传则不做遮挡剔除（单测/演示环境）。</p>
   */
  isOccluded?: (fromX: number, fromZ: number, toX: number, toZ: number) => boolean;
}

export interface ScreenLayerHandle {
  add: (spec: ScreenSpec) => ScreenHandle;
  get: (id: string) => ScreenHandle | null;
  remove: (id: string) => void;
  /** 每帧渲染（主场景 render 之后调用） */
  render: () => void;
  resize: (width: number, height: number) => void;
  /** 屏风层是否正在接管相机（过场中或已进入） */
  isControlling: () => boolean;
  /** 接管期间推进相机过场 */
  updateCamera: () => void;
  /** 当前已进入的屏风 id */
  engagedId: () => string | null;
  /**
   * 换一套题头解析函数并就地重绘所有屏风的题头。
   *
   * <p>语言切换只能改文案，不能重建屏风：CSS3DRenderer 的 transform 缓存在
   * 退出贴脸态时是坏的（老坑），重建还意味着 30 路概览要重新鉴权。</p>
   *
   * @param resolve 原文 → 当前语言的纯函数
   */
  relabelTitles: (resolve: (text: string) => string) => void;
  /**
   * 找出离给定位置最近、且在半径内的可进入屏风。
   * 主循环每帧调它，用来决定"要不要显示按 E 进入的提示"。
   */
  nearest: (x: number, z: number, radius: number) => ScreenHandle | null;
  /** 注册遮挡实体：这些物体在屏风前面时会切掉屏风像素 */
  setOccluders: (objects: THREE.Object3D[]) => void;
  /** 退出任何已进入的屏风 */
  exit: () => void;
  /**
   * 关闭/开启「按距离与视线收放」。
   *
   * <p>收放是为了让远处的屏风不穿墙浮在画面上（见 {@link SCREEN_VISIBLE_FAR}），
   * 但它会把 30m 外的屏风设成 pointer-events:none——单殿 e2e 都是加载后直接点
   * 屏风读内容，不先走位，于是全部点不动。给 e2e 一个可编程开关，
   * 收放本身仍由 world-screen-fade.mjs 专门验收。</p>
   */
  setFadeEnabled: (on: boolean) => void;
  /**
   * 只显示某一面屏风（含它的告示亭），其余全部收起；传 null 恢复。
   *
   * <p>截图评审用：附近殿坊的屏风与亭子都是实心的，会糊满画面，
   * 而 CSS3D 的 display 每帧被渲染器重置、亭子又是 WebGL 实体，藏不掉。</p>
   */
  debugSolo: (id: string | null) => void;
  /**
   * 屏风实体感计数（e2e 用）：屏风数 / 底座数 / 接触阴影数 / 当前处于背面的数量。
   *
   * <p>正反面切换与脚下暗斑都不体现在 DOM 尺寸上，只能读这里。</p>
   */
  stats: () => {
    screens: number;
    halls: number;
    shadows: number;
    back: number;
    list: { id: string; x: number; z: number; facing: number; front: boolean }[];
  };
  dispose: () => void;
}

/** 过场时长（毫秒）。验收要求 ≤800ms，这里留 100ms 余量给低端机的帧抖动 */
const TRANSITION_MS = 680;

/** 进入屏风后屏风占屏幕的比例（按短边算） */
const ENTER_FILL = 0.82;

/**
 * 屏风的可见半径（米，水平距离）。
 *
 * <p><b>为什么必须按距离隐藏：</b>CSS3DRenderer 的元素是 DOM，永远画在 WebGL
 * 画布之上，<b>不做深度测试</b>——屏风哪怕立在内城另一头、隔着三道城墙，
 * 也会被整块画在画面最上层。31 座殿坊各一块屏风，站在出生点就能同时看到十几块
 * 米色纸板"浮"在半空，既穿墙又挡视线，城池看起来像飘满了告示牌。</p>
 *
 * <p>屏风本来就是"走近才读"的物件（脚注写的就是"走近立屏"），所以远处直接收掉，
 * 只留建筑、匾额、牌坊这些真几何。30 米是外城一个坊的尺度：站在街口能看见
 * 最近一两块，回头看不见隔壁坊的。淡入区间 8 米，避免走位时"凭空弹出"。</p>
 */
const SCREEN_VISIBLE_FAR = 30;

/** 淡入起点（米）：这个距离内完全显示 */
const SCREEN_VISIBLE_NEAR = 22;

/**
 * 屏风底边离地高度（米）——它决定屏风插进石台多深。
 *
 * <p>原来屏风中心 y=1.55、中屏高 2.1，底边就悬在地面上方半米，配着 drop-shadow
 * 看就是一块纸板飘着。屏风在城里的身份是"挂在告示亭里的那块板"，底边必须落进石台，
 * 所以构造时统一把底边压到 16cm（石台高 22cm，屏风插进去 6cm）。</p>
 */
const SCREEN_FOOT_LIFT = 0.16;

/**
 * 允许的贴地修正幅度（米）。
 *
 * <p>spec 的 y 是美术按"屏风中心"手工给的，31 处不完全一致（中屏 1.55、小屏 0.85）。
 * 统一压到底边 16cm 时，偏差在 ±0.35m 内的按新规则摆；超出说明这块屏风本来就
 * 在台基或高台上，位置是有意的，一律不动——否则会把屏风拽进台基里。</p>
 */
const SCREEN_FOOT_TOLERANCE = 0.35;

/** 缓动：两端慢中间快，像"走近灯下"而不是"瞬移" */
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

interface Transition {
  fromPos: THREE.Vector3;
  fromQuat: THREE.Quaternion;
  toPos: THREE.Vector3;
  toQuat: THREE.Quaternion;
  startedAt: number;
  /** 过场结束后要进入的屏风；null 表示退出到城中 */
  targetId: string | null;
}

/** 单面屏风 */
class Screen {
  readonly id: string;
  readonly el: HTMLElement;
  readonly body: HTMLElement;
  /** 3D 对象；退出贴脸态时会换一个新的，原因见 {@link Screen#reattach3d} */
  object: CSS3DObject;

  private readonly titleEl: HTMLElement;
  private readonly subEl: HTMLElement;
  private readonly lamp: HTMLElement;
  private readonly foot: HTMLElement;
  private readonly cleanup: (() => void) | null;
  /* 位置与朝向不是常量：进殿时同一面屏风会被搬进室内（内容、鉴权、轮询都不变），
     出殿时再搬回原位。只换 transform，不重建屏风——重建会让 30 路概览重新鉴权，
     还会踩 CSS3DRenderer 的样式缓存坑（见 reattach3d）。 */
  private worldPosition: THREE.Vector3;
  private worldFacing: number;
  private readonly spec: ScreenSpec;

  /** 题头原文（spec 给的或后改的），语言切换时按它重绘 */
  private titleZh: string;
  private subZh: string;
  /** 题头解析函数：原文进、当前语言的文案出 */
  private resolveLabel: (text: string) => string;

  /** 是否已被搬到平面化层（编辑态/贴脸态） */
  planarized = false;
  /** 脚注当前是否处于"贴脸"态（语言切换时按这个状态重画脚注） */
  private focusOn = false;
  /** 上次写进 style 的距离淡入值；相同就跳过，避免每帧触发样式重算 */
  private distFade = 1;
  /** 相机当前是否在屏风正面（false = 背面，显示木背板） */
  private faceFront = true;

  constructor(spec: ScreenSpec, resolveLabel: (text: string) => string = (text) => text) {
    this.spec = spec;
    this.id = spec.id;
    this.titleZh = spec.title ?? '';
    this.subZh = spec.subtitle ?? '';
    this.resolveLabel = resolveLabel;
    const size = SCREEN_SIZES[spec.size ?? 'medium'];
    /* 贴地：把底边摆到 16cm（底座顶面下方 6cm）。
       偏差超过 SCREEN_FOOT_TOLERANCE 的不动——那是在台基上的屏风。 */
    const originalBottom = spec.position[1] - size.h / 2;
    const drop = originalBottom - SCREEN_FOOT_LIFT;
    const applied = Math.abs(drop) <= SCREEN_FOOT_TOLERANCE ? drop : 0;
    this.worldPosition = new THREE.Vector3(
      spec.position[0],
      spec.position[1] - applied,
      spec.position[2],
    );
    this.worldFacing = spec.facing ?? 0;

    /* DOM 结构：外框 → 纸面 → 题头 / 内容 / 脚注。
       外框承担 3D 变换与阴影，纸面承担排版，两者分开是为了让
       "进入时纸面变亮"这类状态不用改一整套背景。 */
    const el = document.createElement('div');
    el.className = 'bws-screen';
    el.dataset.screenId = spec.id;
    el.dataset.size = spec.size ?? 'medium';
    el.dataset.enterable = String(spec.enterable !== false);
    const scale = 1 / PX_PER_UNIT;
    el.style.width = `${size.w * PX_PER_UNIT}px`;
    el.style.height = `${size.h * PX_PER_UNIT}px`;
    // CSS3DObject 的约定：element 像素尺寸 × scale = 世界单位尺寸
    el.style.transformOrigin = '50% 50%';
    /* 基准字号 18px / 200px 每单位 = 0.09 世界米高的字。
       中屏 element 宽 680px（3.4 单位 × 200），这一档下正文能排下 4 列 KPI；
       再大（24px）就只能排 3 列，屏风上的信息密度会低到需要频繁滚动。 */
    el.style.fontSize = '18px';

    const paper = document.createElement('div');
    paper.className = 'bws-paper';

    const head = document.createElement('div');
    head.className = 'bws-head';
    const titleEl = document.createElement('span');
    titleEl.className = 'bws-title';
    titleEl.textContent = this.resolveLabel(this.titleZh);
    const subEl = document.createElement('i');
    subEl.className = 'bws-sub';
    subEl.textContent = this.resolveLabel(this.subZh);
    const lamp = document.createElement('span');
    lamp.className = 'bws-lamp';
    lamp.dataset.tone = spec.tone ?? 'idle';
    head.append(titleEl, subEl, lamp);

    const body = document.createElement('div');
    body.className = 'bws-body';

    const foot = document.createElement('div');
    foot.className = 'bws-foot';

    paper.append(head, body, foot);
    el.appendChild(paper);

    /* 背面：CSS3D 的元素是单面片，从背后看到的是<b>镜像的纸面</b>——
       文字反着、表格反着，一眼就是贴图。真实屏风背面是木板加横枨，
       这里补一块只在"相机在背面"时显示的背板（切换见 setFace）。
       用 DOM 覆盖而不是 backface-visibility + preserve-3d：后者要求
       .bws-screen 设 transform-style: preserve-3d，而它的 filter: drop-shadow
       会强制把 transform-style 打回 flat（CSS 规范），整条路走不通。 */
    const back = document.createElement('div');
    back.className = 'bws-back';
    el.appendChild(back);

    this.el = el;
    this.body = body;
    this.titleEl = titleEl;
    this.subEl = subEl;
    this.lamp = lamp;
    this.foot = foot;

    this.cleanup = spec.mount?.(body) ?? null;

    const object = new CSS3DObject(el);
    object.position.copy(this.worldPosition);
    object.rotation.y = this.worldFacing;
    object.scale.setScalar(scale);
    this.object = object;
  }

  /** 屏风法线的水平分量（指向"正面看它的人"） */
  normal(): THREE.Vector3 {
    return new THREE.Vector3(Math.sin(this.worldFacing), 0, Math.cos(this.worldFacing));
  }

  /**
   * 换一个新的 3D 对象（贴脸态退回 3D 时用）。
   *
   * <p><b>为什么要换对象，而不是复用原来那个：</b>three 的 CSS3DRenderer 用
   * {@code WeakMap<object, {style}>} 缓存"上次写进 {@code element.style.transform}
   * 的字符串"，只有字符串变了才重写。屏风退出贴脸态后位置/旋转/缩放与进入前完全一样
   * （相机也被还原），算出来的样式字符串与缓存里那条逐字符相同 → 渲染器认定
   * "已经写过"直接跳过；而我们刚刚把 inline transform 清空了，于是元素停在
   * "无变换"状态：视觉上是一块巨大的纸面糊在镜头上，且再也点不动。
   * 新建对象等于让缓存必然失效 —— 比"改一下坐标再改回来"这种抖动干净得多。</p>
   */
  reattach3d(): void {
    const previous = this.object;
    const next = new CSS3DObject(this.el);
    next.position.copy(previous.position);
    next.rotation.copy(previous.rotation);
    next.scale.copy(previous.scale);
    next.visible = previous.visible;
    next.renderOrder = previous.renderOrder;
    next.layers.mask = previous.layers.mask;
    this.object = next;
  }

  /**
   * 把屏风搬到新的世界位置（可选新朝向）。
   *
   * <p><b>为什么搬而不是重建：</b>殿内的业务屏与殿前那块是同一面屏风——同一份
   * 页面定义、同一条鉴权、同一个轮询定时器。重建等于把 30 路概览重新问一遍，
   * 且旧屏风的 DOM 必须彻底拆干净，否则 CSS3D 层会留下看不见但吃点击的残片。</p>
   *
   * <p>告示亭与接触阴影<b>不跟着搬</b>：它们是"城里那座亭子"的实体，
   * 搬进室内会变成厅堂中间立一座瓦顶亭子。实例矩阵留在城里原位，
   * 而玩家此时在 400 米高空，看不到它们。</p>
   *
   * <p>调用方负责在贴脸态之外调用（贴脸时屏风在平面化层，位置由 2D transform 决定）。</p>
   */
  moveTo(position: [number, number, number], facing?: number): void {
    this.worldPosition.set(position[0], position[1], position[2]);
    if (facing !== undefined) {
      this.worldFacing = facing;
    }
    this.object.position.copy(this.worldPosition);
    this.object.rotation.y = this.worldFacing;
    this.object.updateMatrixWorld();
    /* 位置变了，正/背面判定与脚注里的"距离"都要按新位置重算；
       下一帧 updateDistanceFade 会写回 fade，这里先按"在正面"重置，
       避免搬进室内后第一帧还挂着"背面木框"。 */
    this.setFace(true);
  }

  center(): THREE.Vector3 {
    return this.worldPosition.clone();
  }

  /** 水平距离（米）：可见性只按水平距离算，抬头低头不该让屏风闪 */
  distanceTo(x: number, z: number): number {
    return Math.hypot(this.worldPosition.x - x, this.worldPosition.z - z);
  }

  /** 屏风朝向（弧度，绕 y 轴）：底座要跟着它转，不能一律朝南 */
  facing(): number {
    return this.worldFacing;
  }

  /**
   * 按距离设置淡入度（0 = 完全隐藏，1 = 完全显示）。
   *
   * <p>用 opacity 而不是 visibility/display：opacity 不会让元素从 CSS3DRenderer
   * 的样式缓存里掉出去，也不会打断正在进行的贴脸过场（过场里屏风是被搬到
   * 平面化层的，那种状态由调用方强制设 1）。</p>
   *
   * <p>隐藏时同时关掉 pointer-events：CSS3D 层是整块透明画布，看不见的屏风
   * 仍然会接点击，玩家会点到"空气"。</p>
   */
  setDistanceFade(fade: number): boolean {
    const v = fade <= 0.01 ? 0 : fade >= 0.99 ? 1 : Math.round(fade * 1000) / 1000;
    if (v === this.distFade) {
      return false;
    }
    this.distFade = v;
    this.el.style.opacity = v === 1 ? '' : String(v);
    this.el.style.pointerEvents = v === 0 ? 'none' : '';
    return true;
  }

  /** 当前淡入值（0 = 隐藏）：底座要跟着它一起收放 */
  get fade(): number {
    return this.distFade;
  }

  /**
   * 切换正/背面。
   *
   * <p>CSS3D 元素没有背面几何，从背后看就是一块水平翻转的纸面——字全是反的。
   * 真实屏风背面是木框加横枨，所以相机绕到背面时盖一块背板（见 .bws-back）。</p>
   *
   * <p>由调用方带滞回地调（见 {@link updateDistanceFade}），这里只负责"变没变"。</p>
   *
   * @returns 是否真的切换了（false = 状态没变，不必动 DOM）
   */
  setFace(front: boolean): boolean {
    if (front === this.faceFront) {
      return false;
    }
    this.faceFront = front;
    this.el.dataset.face = front ? 'front' : 'back';
    return true;
  }

  /** 当前是否显示正面（调试/e2e 用） */
  isFront(): boolean {
    return this.faceFront;
  }

  /** 告示亭在 InstancedMesh 里的实例序号；-1 = 没分到（超上限） */
  hallIndex = -1;

  /** 这座亭子的实例矩阵（世界坐标已烘进去）：显隐切换时按它写回 */
  readonly hallMatrix = new THREE.Matrix4();

  /** 屏风深度替身的矩阵（与屏风同中心同朝向，尺寸 = 屏风宽高） */
  readonly depthMatrix = new THREE.Matrix4();

  /** 石台矩阵：竖向不缩放，台面恒定 0.22 米，与亭子木构件的矩阵分开存 */
  readonly stoneMatrix = new THREE.Matrix4();

  /** 接触阴影在 InstancedMesh 里的实例序号；-1 = 没分到（超上限） */
  shadowIndex = -1;

  /** 接触阴影矩阵：显隐切换时按它写回 */
  readonly shadowMatrix = new THREE.Matrix4();

  sizeWorld(): { w: number; h: number } {
    return SCREEN_SIZES[this.spec.size ?? 'medium'];
  }

  /** 相机要站的位置：法线方向上，距离按"屏风占满 82% 短边"反算 */
  enterPose(camera: THREE.PerspectiveCamera): {
    position: THREE.Vector3;
    quaternion: THREE.Quaternion;
  } {
    const { w, h } = this.sizeWorld();
    const vFov = (camera.fov * Math.PI) / 180;
    const tanV = Math.tan(vFov / 2);
    // 竖向受 fov 限制，横向受 aspect 限制，取更远的那个才不会切边
    const distV = h / 2 / tanV / ENTER_FILL;
    const distH = w / 2 / (tanV * camera.aspect) / ENTER_FILL;
    const dist = this.spec.enterDistance ?? Math.max(distV, distH);

    const position = this.center().add(this.normal().multiplyScalar(dist));
    // 屏风朝向固定，相机沿法线反推朝向即"正视屏风"
    const m = new THREE.Matrix4().lookAt(position, this.center(), new THREE.Vector3(0, 1, 0));
    const quaternion = new THREE.Quaternion().setFromRotationMatrix(m);
    return { position, quaternion };
  }

  setTitle(title: string, subtitle?: string): void {
    this.titleZh = title;
    if (subtitle !== undefined) {
      this.subZh = subtitle;
    }
    this.paintTitle();
  }

  /**
   * 换一套题头解析函数并就地重绘。
   *
   * @param resolve 原文 → 当前语言的纯函数
   */
  setLabelResolver(resolve: (text: string) => string): void {
    this.resolveLabel = resolve;
    this.paintTitle();
  }

  /** 按当前解析函数把题头原文画上去 */
  private paintTitle(): void {
    this.titleEl.textContent = this.resolveLabel(this.titleZh);
    this.subEl.textContent = this.resolveLabel(this.subZh);
    this.spec.relabelBody?.(this.body);
    // 脚注也是要给人读的：切语言时不能只换题头，留半句中文在最下边
    this.paintFoot();
  }

  /** 进入前的业务校验：无权限时只远观 */
  canEnter(): boolean {
    return this.spec.canEnter ? this.spec.canEnter() : true;
  }

  setTone(tone: ScreenTone): void {
    this.lamp.dataset.tone = tone;
  }

  setEnterable(on: boolean): void {
    this.el.dataset.enterable = String(on);
  }

  setFocus(on: boolean): void {
    this.focusOn = on;
    this.el.dataset.focus = String(on);
    this.el.classList.toggle('is-active', on);
    this.paintFoot();
  }

  /**
   * 按当前语言与贴脸状态重画脚注。
   *
   * <p>键位标签（{@code <kbd>}）不进词表：它教的是键盘上的那个字母，不该跟着语言变。
   * 只有祈使句与状态词走 {@link resolveLabel}。</p>
   */
  private paintFoot(): void {
    const t = this.resolveLabel;
    if (!this.focusOn && this.spec.enterable === false) {
      this.foot.innerHTML = `<span>${t('尚未接入')}</span><span>OFFLINE</span>`;
      return;
    }
    this.foot.innerHTML = this.focusOn
      ? `<span><kbd>Esc</kbd> ${t('退出屏风 · 内容可滚动')}</span><span>CLOSE</span>`
      : `<span><kbd>E</kbd> ${t('或点击进入')}</span><span>OPEN</span>`;
  }

  /** 未进入时的脚注：给个"能进"的提示，而不是一块死板 */
  resetFoot(): void {
    this.focusOn = false;
    this.paintFoot();
  }

  destroy(): void {
    this.cleanup?.();
    this.el.remove();
  }
}

/**
 * 屏风内 antd 弹层的容器工厂（T2.12）。
 *
 * <p>antd 的 Select / DatePicker / Tooltip / Dropdown 默认把浮层挂到
 * `document.body`。在屏风里这是致命的：浮层一旦离开 3D 变换的祖先，
 * 相机一动它就与原控件脱节，漂在屏幕坐标上（S0 的 T0.5 用三张对照图确认过）。</p>
 *
 * <p>用法（S3 数据厅里统一这么包）：</p>
 * <pre>{`
 *   <ConfigProvider getPopupContainer={screenPopupContainer(screen.body)}>
 *     ...业务组件...
 *   </ConfigProvider>
 * `}</pre>
 *
 * <p>内容区 `.bws-body` 已设 `position: relative`，所以浮层会以它为定位基准，
 * 跟着屏风一起缩放、一起倾斜。</p>
 *
 * @param host 屏风内容区元素（{@link ScreenHandle.body}）
 * @returns 可直接传给 `getPopupContainer` 的函数
 */
export function screenPopupContainer(host: HTMLElement): () => HTMLElement {
  return () => host;
}

/**
 * 屏风渲染层。持有 CSS3D 渲染器、遮挡画布与相机过场状态。
 *
 * <p>一个实例管全城所有屏风：它们共用一个 CSS3D 场景、一台相机、一块遮挡画布。
 * 每面屏风只是场景里的一个 {@link CSS3DObject}，代价是"一个 DOM 子树 + 一次矩阵乘法"。</p>
 */
export function createScreenLayer(options: ScreenLayerOptions): ScreenLayerHandle {
  const { host, css3dRoot, occluderRoot, camera, scene } = options;

  const css3dScene = new THREE.Scene();
  const css3d = new CSS3DRenderer();
  css3dRoot.appendChild(css3d.domElement);

  /* 遮挡画布：独立 WebGL 上下文，只画 OCCLUDER_LAYER。
     不共用主 renderer 是因为主 renderer 画的是不透明背景，
     叠在屏风上会整块糊死（S0 踩过：忘了摘 scene.background，全屏变黑）。 */
  const occluder = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  occluder.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  occluder.setClearColor(0x000000, 0);
  occluderRoot.appendChild(occluder.domElement);

  const screens = new Map<string, Screen>();
  /** 距离/视线收放总开关（默认开；e2e 可用 setFadeEnabled(false) 关掉，见接口注释） */
  let fadeEnabled = true;
  /**
   * 只显示某一面屏风（截图评审/调试用）。
   *
   * <p>为什么需要：屏风是 CSS3D、亭子是 WebGL，两者都是"实心的"——
   * 想给某座亭子拍一张干净的特写，附近殿坊的屏风与亭子会糊满画面，
   * 而 CSS3D 的 display 每帧会被渲染器重置（只能用 visibility），
   * 亭子更是 WebGL 实体，藏不掉。这里直接让收放逻辑把其他屏风连同亭子一起收掉。</p>
   */
  let soloId: string | null = null;

  /**
   * 告示亭：每面屏风一座真亭子（石台/柱/枋/瓦顶），2 个 InstancedMesh。
   *
   * <p>为什么要有它：屏风是 CSS3D 元素，在 WebGL 里没有任何几何——贴地之后
   * 像"一片纸立在地上"，绕到侧面就是一张纸。给它一座真亭子，屏风才是
   * "挂在亭子中间的那块板"，从任何角度看都是城里的一个实体。</p>
   *
   * <p>上限 64：屏风现有 31 块，留一倍余量；超出的直接不画亭子（宁可少座，
   * 不能在运行中重建 InstancedMesh）。</p>
   */
  const HALL_MAX = 64;
  const halls = createScreenHalls(scene, HALL_MAX);
  /** 复用同一个矩阵拼装对象，避免每次 add 都新建 */
  const hallDummy = new THREE.Object3D();

  /**
   * 屏风的「深度替身」：一个和屏风同尺寸、只写深度不写颜色的平面。
   *
   * <p><b>为什么遮挡遮罩需要它：</b>遮罩层是独立 WebGL 画布，叠在 CSS3D 层
   * 之上、<b>不做任何深度比较</b>——它只会"把注册的实体全画出来"。于是亭子的
   * 柱、枋、瓦顶无论站在屏风前面还是后面，都会在屏风上留下一块剪影，正面看
   * 整块板直接被柱子劈黑。</p>
   *
   * <p>解法是先把每块屏风的平面写进遮挡画布的深度缓冲（colorWrite=false，
   * 只留深度），随后遮挡实体按 depthTest 正常绘制：比屏风远的被深度测试剔掉，
   * 只有真正挡在镜头与屏风之间的实体才留下剪影。屏风于是真的"嵌"进亭子——
   * 柱子从它前面过时切掉一条，绕到后面时亭子完整。</p>
   *
   * <p>平面法线朝 +Z、与屏风同朝向，双面可见：背面看屏风时深度替身照样要写，
   * 否则背面那一侧的亭子构件又会把 DOM 背板劈穿。</p>
   */
  const depthGeo = new THREE.PlaneGeometry(1, 1);
  const depthMat = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: true,
    depthTest: true,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const screenDepth = new THREE.InstancedMesh(depthGeo, depthMat, HALL_MAX);
  screenDepth.name = 'bww-screen-depth';
  screenDepth.count = 0;
  screenDepth.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  /* 实例矩阵在"屏风位置"和"地下 500 米"之间跳，包围球算不准 —— 同阴影的坑 */
  screenDepth.frustumCulled = false;
  screenDepth.layers.enable(OCCLUDER_LAYER);
  const depthScene = new THREE.Scene();
  depthScene.add(screenDepth);

  /**
   * 屏风脚下的接触阴影：一块贴地的柔和暗斑。
   *
   * <p>屏风本体是 CSS3D，WebGL 里一个三角形都没有，所以它<b>不投影</b>——
   * 阳光明明从侧面来，地上却什么都没有，加上底座投出的一小块硬阴影，
   * 整块屏风看着像"贴"在地面上的一张贴纸。这里补一圈软暗斑（模拟 AO），
   * 让屏风与地面之间有过渡。</p>
   *
   * <p>为什么不用真阴影：真阴影要 castShadow + 一份几何，屏风没有几何；
   * 而 CSS3D 层永远画在 WebGL 之上，阴影画在屏风下沿反而会被屏风自己盖住。
   * 一块带径向渐变的贴地平面是唯一能同时满足"软""不穿帮""1 个 DC"的做法。</p>
   *
   * <p>上限同样 64，与底座一致；超出直接不画。</p>
   */
  const SHADOW_MAX = 64;
  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    color: 0x120c05,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    /* 不受色调映射：ACES 会把这块纯黑的软阴影提亮成灰雾，
       而它本来就该是"地面变暗一点"，不是受光物体。 */
    toneMapped: false,
  });
  const screenShadows = new THREE.InstancedMesh(shadowGeo, shadowMat, SHADOW_MAX);
  screenShadows.name = 'bww-screen-shadows';
  screenShadows.count = 0;
  screenShadows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  /* 关掉视锥剔除：实例矩阵会随屏风显隐在"地面"和"地下 500 米"之间跳，
     包围球算不准；64 个实例全画也就 2 个三角形，不值得为它做剔除。 */
  screenShadows.frustumCulled = false;
  screenShadows.renderOrder = 1;
  scene.add(screenShadows);
  const shadowDummy = new THREE.Object3D();

  /** 径向渐变的软暗斑贴图（64×64 足够，它会被拉成椭圆且永远在半透明状态） */
  function createContactShadowTexture(): THREE.Texture {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.55)');
      g.addColorStop(0.75, 'rgba(255,255,255,0.16)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /** 给一面屏风铺接触阴影：中心对齐屏风，沿法线方向略扁（贴地的暗斑是椭圆） */
  function placeShadow(screen: Screen): void {
    if (screenShadows.count >= SHADOW_MAX) {
      return;
    }
    const { w, h } = screen.sizeWorld();
    const center = screen.center();
    const groundY = center.y - h / 2 - SCREEN_FOOT_LIFT;
    shadowDummy.position.set(center.x, groundY + 0.02, center.z);
    shadowDummy.rotation.set(0, screen.facing(), 0);
    /* 沿屏风宽度方向铺到"宽 + 2.4"：暗斑要比屏风宽出一截，
       正好等于"光被挡住后地面渐暗"的范围；进深方向 1.7 米。 */
    shadowDummy.scale.set(w + 2.4, 1, 1.7);
    shadowDummy.updateMatrix();
    screen.shadowIndex = screenShadows.count;
    screen.shadowMatrix.copy(shadowDummy.matrix);
    screenShadows.setMatrixAt(screenShadows.count, shadowDummy.matrix);
    screenShadows.count += 1;
    screenShadows.instanceMatrix.needsUpdate = true;
  }

  /** 阴影跟着屏风一起显隐（否则远处会散落一堆"没有屏风的黑斑"） */
  function syncShadow(screen: Screen): void {
    const index = screen.shadowIndex;
    if (index < 0) {
      return;
    }
    screenShadows.setMatrixAt(index, screen.fade > 0 ? screen.shadowMatrix : hiddenMatrix);
    screenShadows.instanceMatrix.needsUpdate = true;
  }

  /**
   * 给一面屏风立一座亭子。
   *
   * <p>亭子按中屏尺寸建、实例统一缩放 {@code w / HALL_BASE_W}：三档屏风几乎等比，
   * 缩放后柱子会跟着粗一点、顶会跟着高一点，正好是大亭配大屏（见 screen-hall.ts）。</p>
   *
   * <p>石台顶面比屏风底边高 {@link SCREEN_FOOT_LIFT}：屏风下沿插进台子里，
   * 不是"摆在上面"——摆在上面会因为 CSS3D 永远画在最上层而露一条缝。</p>
   */
  function placeHall(screen: Screen): void {
    if (halls.wood.count >= HALL_MAX) {
      return;
    }
    const { w, h } = screen.sizeWorld();
    const center = screen.center();
    const groundY = center.y - h / 2 - SCREEN_FOOT_LIFT;
    /* 横竖分开缩放。亭子是按中屏（3.4 × 2.1）建的，三档屏风的宽高比并不真正
       等比——小屏 2.2×1.4 = 1.57、中屏 1.62、大屏 1.61。以前只按宽度统一缩放，
       小屏（1.4 高）套进按中屏 2.1 建的亭子后，屏风顶会比上枋底高出 10cm，
       正好戳进瓦檐——远看就是"板子从屋顶里长出来"。
       竖向按「屏风顶（0.16 + h）对上枋底（2.26）」反算，三档都严丝合缝。 */
    const sx = w / HALL_BASE_W;
    const sy = (SCREEN_FOOT_LIFT + h) / HALL_BEAM_BOTTOM;
    hallDummy.position.set(center.x, groundY, center.z);
    hallDummy.rotation.set(0, screen.facing(), 0);
    hallDummy.scale.set(sx, sy, sx);
    hallDummy.updateMatrix();
    screen.hallIndex = halls.wood.count;
    screen.hallMatrix.copy(hallDummy.matrix);
    /* 石台不跟竖向缩放：台面高必须恒为 0.22 米，否则小屏的板会悬空（见
       ScreenHalls.set 的注释）。 */
    hallDummy.scale.set(sx, 1, sx);
    hallDummy.updateMatrix();
    screen.stoneMatrix.copy(hallDummy.matrix);
    halls.set(halls.wood.count, screen.hallMatrix, screen.stoneMatrix);
    /* 三批共用同一个实例序号：count 必须一起推进，否则只有 wood 会画出来
       （stone / tile 停在 0，看着就是"只剩一副空架子"）。 */
    for (const mesh of [halls.stone, halls.wood, halls.tile]) {
      mesh.count += 1;
      mesh.computeBoundingSphere();
    }
    /* 深度替身与屏风同尺寸、同朝向、同中心（不是亭子的 groundY 基准：
       深度比的是屏风这块板本身，不是它的底座）。 */
    hallDummy.position.set(center.x, center.y, center.z);
    hallDummy.scale.set(w, h, 1);
    hallDummy.updateMatrix();
    screenDepth.setMatrixAt(screen.hallIndex, hallDummy.matrix);
    screen.depthMatrix.copy(hallDummy.matrix);
    screenDepth.count = Math.max(screenDepth.count, screen.hallIndex + 1);
    screenDepth.instanceMatrix.needsUpdate = true;
  }

  /**
   * 亭子跟着屏风一起显隐。
   *
   * <p>屏风被收起时如果亭子还立着，城里就会散落一堆"空亭子"——远看像立了
   * 三十个没有内容的告示架。这里把实例矩阵换成零缩放，实例退化成不可见。</p>
   */
  /* 隐藏用"缩到 1e-4 + 沉到地下"，而不是全 0 矩阵：
     全 0 会把顶点塌到世界原点，InstancedMesh 的包围球随之缩成一个点，
     整批可能被视锥剔除——一块屏风显出来时亭子却没了。 */
  const hiddenMatrix = new THREE.Matrix4().makeScale(1e-4, 1e-4, 1e-4).setPosition(0, -500, 0);
  function syncHall(screen: Screen): void {
    const index = screen.hallIndex;
    if (index < 0) {
      return;
    }
    if (screen.fade > 0) {
      halls.set(index, screen.hallMatrix, screen.stoneMatrix);
      screenDepth.setMatrixAt(index, screen.depthMatrix);
    } else {
      halls.hide(index);
      /* 深度替身也要一起撤：一份隐形但仍在写深度的平面会继续挡掉
         它后面那些亭子的剪影，远处的柱子就会莫名其妙地穿不过去。 */
      screenDepth.setMatrixAt(index, hiddenMatrix);
    }
    screenDepth.instanceMatrix.needsUpdate = true;
  }

  /** 题头解析函数（语言切换时整体换掉，新加的屏风也用它） */
  let resolveLabel: (text: string) => string = options.resolveLabel ?? ((text) => text);
  /** 进入屏风时压暗背景的遮罩：在过场一开始就淡入，比"到了才暗"自然 */
  const dimEl = document.getElementById('bww-screen-dim');
  /**
   * 平面化层：进入屏风后把屏风从 3D 容器搬到这里，用 2D 仿射定位。
   *
   * <p>为什么必须搬：IME 候选框的位置由浏览器按元素的 layout 位置算，而 CSS3D 里
   * 元素带 `matrix3d` 的祖先后，layout 坐标与视觉位置脱节，候选框会飘到别处。
   * 搬到没有 3D 祖先的层里、用 2D `translate + scale` 摆到同一个屏幕矩形上，
   * 视觉几乎无差别（此时屏风正对相机，透视退化成仿射），但输入法瞬间正常。</p>
   *
   * <p>这同时就是 T2.11 的"贴脸静室"：屏风铺满视野、内容可滚动可输入，
   * 长文与大表都在这里读。</p>
   */
  const planarRoot = document.getElementById('bww-planar');
  /** 按进入顺序记录可点击的屏风，供键盘 Tab 式循环（暂未用，留作导航） */
  let engaged: string | null = null;
  let transition: Transition | null = null;
  let disposed = false;
  /** 进入期间被临时改过层的灯，退出时还原 */
  const occluderObjects: THREE.Object3D[] = [];

  /**
   * 永远参与遮挡的实体：屏风自己的亭子（石台 / 木构件 / 瓦顶）。
   *
   * <p>不注册它们，遮挡 pass 就永远是空的——屏风是 CSS3D 元素，画在一切 WebGL
   * 之上，柱子和上枋再真也切不掉它一条边，绕到侧面看就是"一块板贴在亭子照片上"。
   * 城池其它实体（城墙、殿身）要按需追加，见 {@link setOccluders}。</p>
   */
  const baseOccluders: THREE.Object3D[] = [halls.stone, halls.wood, halls.tile];

  /* 立刻跑一次：setOccluders 负责把光源补进遮挡层。漏了这步，遮挡实体在
     camera.layers.set(1) 的 pass 里没有灯，会全部退化成纯黑剪影。 */
  setOccluders([]);

  const width = () => host.clientWidth || window.innerWidth;
  const height = () => host.clientHeight || window.innerHeight;

  css3d.setSize(width(), height());
  occluder.setSize(width(), height());

  /* ---------------- 相机过场 ---------------- */

  /**
   * 把屏风从 3D 容器搬到平面化层，锁在它当前的屏幕矩形上。
   *
   * <p>关键在于用 `rect.width / element.offsetWidth` 反算缩放：屏风在 CSS 里是
   * 680×420 的布局盒，屏幕上被 3D 投影成 1181×729，这两个数的比值就是需要的
   * 2D scale。用 `getBoundingClientRect` 而不是复刻投影矩阵，是因为它天然包含了
   * devicePixelRatio、页面缩放、浏览器全屏等所有因素——自己算一定会漏。</p>
   */
  function planarize(screen: Screen): void {
    if (!planarRoot || screen.planarized) return;
    const rect = screen.el.getBoundingClientRect();
    const w = screen.el.offsetWidth || 1;
    const h = screen.el.offsetHeight || 1;

    /* 先摘出 CSS3D 场景，否则渲染器每帧会继续改写它的 transform，
       把它从 2D 定位里拽回去。 */
    css3dScene.remove(screen.object);
    planarRoot.appendChild(screen.el);

    screen.el.style.position = 'absolute';
    screen.el.style.left = '0';
    screen.el.style.top = '0';
    screen.el.style.transformOrigin = '0 0';
    screen.el.style.transform = `translate(${rect.left}px, ${rect.top}px) scale(${
      rect.width / w
    }, ${rect.height / h})`;

    /* 平面化层整层不吃事件，只有屏风自己吃——否则它会盖住整个视口的点击 */
    planarRoot.style.pointerEvents = 'none';
    screen.el.style.pointerEvents = 'auto';
    screen.planarized = true;
  }

  /** 还原回 3D：清掉内联样式，交回 CSS3DRenderer 每帧重算 */
  function unplanarize(screen: Screen): void {
    if (!planarRoot || !screen.planarized) return;
    screen.el.style.transform = '';
    screen.el.style.left = '';
    screen.el.style.top = '';
    screen.el.style.transformOrigin = '50% 50%';
    screen.el.style.pointerEvents = '';
    planarRoot.removeChild(screen.el);
    css3dScene.remove(screen.object);
    /* 必须换一个新对象再挂回场景：复用原对象会命中渲染器的样式缓存，
       导致 transform 永远不会被重写（详见 Screen#reattach3d 的说明）。 */
    screen.reattach3d();
    css3dScene.add(screen.object);
    screen.planarized = false;
  }

  /** 平面化状态下窗口尺寸变化不必重贴：
      2D transform 是绝对像素，屏风会稳稳停在原处（可能不再居中，但不会错乱）。
      真正需要重算的是"相机投影变了"——而屏风接管期间相机是锁死的。
      与其写一个必然出现"缩放套缩放"的 replanarize，不如让玩家退出重进。 */

  function beginTransition(targetId: string | null): void {
    const now = performance.now();
    const fromPos = camera.position.clone();
    const fromQuat = camera.quaternion.clone();

    let toPos: THREE.Vector3;
    let toQuat: THREE.Quaternion;

    if (targetId) {
      const screen = screens.get(targetId);
      if (!screen) return;
      const pose = screen.enterPose(camera);
      toPos = pose.position;
      toQuat = pose.quaternion;
    } else {
      const follow = options.getFollowPose();
      toPos = follow.position.clone();
      const m = new THREE.Matrix4().lookAt(
        follow.position,
        follow.target,
        new THREE.Vector3(0, 1, 0),
      );
      toQuat = new THREE.Quaternion().setFromRotationMatrix(m);
      // 从屏风飞回跟随位时，若玩家站在屏风背后，直线插值会穿过屏风。
      // 抬一点高度绕过去，比硬穿自然（屏风高 2–3 米，抬 4 米够）。
      if (fromPos.distanceTo(toPos) > 3) {
        toPos.y = Math.max(toPos.y, fromPos.y + 1.2);
      }
    }

    transition = { fromPos, fromQuat, toPos, toQuat, startedAt: now, targetId };
    dimEl?.classList.toggle('is-on', Boolean(targetId));
  }

  function applyTransition(now: number): void {
    if (!transition) return;
    const t = Math.min(1, (now - transition.startedAt) / TRANSITION_MS);
    const k = easeInOutCubic(t);

    camera.position.lerpVectors(transition.fromPos, transition.toPos, k);
    camera.quaternion.slerpQuaternions(transition.fromQuat, transition.toQuat, k);

    if (t >= 1) {
      const target = transition.targetId;
      transition = null;
      if (target) {
        engaged = target;
        const current = screens.get(target);
        current?.setFocus(true);
        /* 相机已到位，此刻平面化：屏风正对相机，3D 透视退化成仿射，
           2D 贴上去与原画面几乎无差，但输入法从此正常（T2.10）。 */
        if (current) planarize(current);
        document.body.dataset.screenEngaged = target;
      } else {
        engaged = null;
        // 退出过场结束，把之前为了遮闪而隐藏的屏风放回来
        for (const s of screens.values()) {
          s.el.style.visibility = '';
        }
        delete document.body.dataset.screenEngaged;
      }
      options.onEngagedChange?.(target);
    }
  }

  /* ---------------- 交互 ---------------- */

  function enterScreen(screen: Screen): void {
    if (engaged === screen.id || transition?.targetId === screen.id) return;
    if (screen.el.dataset.enterable !== 'true') return;
    if (!screen.canEnter()) return;
    // 切到别的屏风：先复位它的视觉态与平面化，避免两个屏风同时亮着
    if (engaged) {
      const prev = screens.get(engaged);
      prev?.setFocus(false);
      if (prev) unplanarize(prev);
    }
    beginTransition(screen.id);
  }

  function exitScreen(): void {
    if (!engaged && !transition?.targetId) return;
    if (engaged) {
      const current = screens.get(engaged);
      current?.setFocus(false);
      if (current) {
        /* 相机马上要动，屏风必须先回到 3D 世界，否则它会钉在屏幕上不动。
           但搬回去的这一帧 CSS3DRenderer 还没重新算矩阵，会闪一下左上角——
           所以先藏起来，等过场结束再放回可见。 */
        current.el.style.visibility = 'hidden';
        unplanarize(current);
      }
    }
    beginTransition(null);
  }

  /* 滚轮仲裁：屏风内滚动不该带动相机变焦。
     相机滚轮监听挂在 window 的冒泡阶段（city.ts），所以这里在 document 的冒泡阶段
     截停即可——document 比 window 早，能拦住。

     为什么挂 document 而不是 css3dRoot：屏风进入贴脸态后会被搬到平面化层，
     已经不在 css3dRoot 子树里；挂在容器上就只能管"没进屏风"的那一半场景。 */
  function onWheel(event: WheelEvent): void {
    const target = event.target as HTMLElement | null;
    if (target && target.closest('.bws-screen')) {
      event.stopPropagation();
    }
  }

  /* 全局 Esc：屏风处于进入态时优先退出，不再传给城里的"停步"逻辑 */
  function onKeyDown(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    if (!engaged && !transition?.targetId) return;
    event.stopPropagation();
    event.preventDefault();
    exitScreen();
  }

  /* 点屏风 = 进入。用 click 而不是 pointerdown：
     玩家拖拽调整视角时手指可能从屏风上划过，click 不会被触发。 */
  function onScreenClick(event: MouseEvent, screen: Screen): void {
    event.stopPropagation();
    if (engaged === screen.id) return;
    enterScreen(screen);
  }

  /* 可编辑元素聚焦时通知外层：主循环据此暂停行走，也让 HUD 收起提示。
     监听挂 document 而不是 css3dRoot——屏风进入贴脸态后已经被搬到平面化层，
     不在 css3dRoot 子树里了，挂在容器上会漏掉全部输入事件。 */
  function editableTarget(event: FocusEvent): HTMLElement | null {
    const target = event.target as HTMLElement | null;
    if (!target) return null;
    // 只管屏风里的输入：城里其他面板（喊话、聊天）有自己的开合管理
    if (!target.closest('.bws-screen')) return null;
    const tag = target.tagName;
    const editable =
      tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    return editable ? target : null;
  }

  function onFocusIn(event: FocusEvent): void {
    if (editableTarget(event)) options.onDomFocus?.(true);
  }

  function onFocusOut(event: FocusEvent): void {
    if (editableTarget(event)) options.onDomFocus?.(false);
  }

  window.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('wheel', onWheel, { passive: false });
  document.addEventListener('focusin', onFocusIn);
  document.addEventListener('focusout', onFocusOut);

  /* ---------------- 对外 API ---------------- */

  /** 屏风与它的点击监听一一对应，销毁时按 id 取回解绑 */
  const clickHandlers = new Map<string, (e: MouseEvent) => void>();

  function disposeScreen(id: string): void {
    const screen = screens.get(id);
    if (!screen) return;
    const handler = clickHandlers.get(id);
    if (handler) {
      screen.el.removeEventListener('click', handler);
      clickHandlers.delete(id);
    }
    if (engaged === id) exitScreen();
    css3dScene.remove(screen.object);
    screens.delete(id);
    screen.destroy();
  }

  /** 句柄是屏风的轻量视图：同一面屏风无论取多少次，行为都一致 */
  function makeHandle(screen: Screen): ScreenHandle {
    return {
      id: screen.id,
      el: screen.el,
      body: screen.body,
      setTitle: (t, s) => screen.setTitle(t, s),
      setTone: (t) => screen.setTone(t),
      setEnterable: (on) => {
        screen.setEnterable(on);
        screen.resetFoot();
      },
      enter: () => enterScreen(screen),
      exit: exitScreen,
      move: (position, facing) => screen.moveTo(position, facing),
      center: () => {
        const c = screen.center();
        return { x: c.x, y: c.y, z: c.z };
      },
      facing: () => screen.facing(),
      isEngaged: () => engaged === screen.id,
      destroy: () => disposeScreen(screen.id),
    };
  }

  function add(spec: ScreenSpec): ScreenHandle {
    const screen = new Screen(spec, resolveLabel);
    screens.set(spec.id, screen);
    css3dScene.add(screen.object);
    placeHall(screen);
    placeShadow(screen);
    screen.resetFoot();

    const clickHandler = (e: MouseEvent) => onScreenClick(e, screen);
    screen.el.addEventListener('click', clickHandler);
    clickHandlers.set(spec.id, clickHandler);

    return makeHandle(screen);
  }

  /**
   * 换一套题头解析函数并就地重绘所有屏风。
   *
   * @param resolve 原文 → 当前语言的纯函数
   */
  function relabelTitles(resolve: (text: string) => string): void {
    resolveLabel = resolve;
    for (const screen of screens.values()) {
      screen.setLabelResolver(resolve);
    }
  }

  /** 是否已把场景里的灯补进遮挡层（见 tagLights） */
  let lightsTagged = false;

  /**
   * 把场景里所有灯补上遮挡层。
   *
   * <p>遮挡 pass 用 {@code camera.layers.set(1)} 过滤，会把层 0 的光源一起滤掉，
   * 结果所有遮挡实体变成纯黑剪影（S0 踩过）。灯是在 createScreenLayer 之后才加进
   * 场景的（city.ts 先建屏风层、再建光照），所以这步不能只在构造时做一次——
   * 首帧渲染前还要再补一次。</p>
   */
  function tagLights(): void {
    scene.traverse((child) => {
      const light = child as THREE.Light;
      if (light.isLight) {
        light.layers.enable(OCCLUDER_LAYER);
      }
    });
  }

  function setOccluders(objects: THREE.Object3D[]): void {
    for (const obj of occluderObjects) {
      obj.traverse((child) => child.layers.disable(OCCLUDER_LAYER));
    }
    occluderObjects.length = 0;
    for (const obj of [...baseOccluders, ...objects]) {
      obj.traverse((child) => {
        child.layers.enable(OCCLUDER_LAYER);
      });
      occluderObjects.push(obj);
    }
    tagLights();
  }

  /**
   * 按相机距离收放屏风（每帧一次）。
   *
   * <p>见 {@link SCREEN_VISIBLE_FAR} 的说明：CSS3D 不参与深度测试，远处的屏风
   * 会穿透城墙画在最上层。这里只处理"没进屏风"的常态；贴脸态与过场目标
   * 一律强制显示，否则相机会飞向一块被自己隐藏起来的屏风。</p>
   */
  function updateDistanceFade(): void {
    const cx = camera.position.x;
    const cz = camera.position.z;
    if (!fadeEnabled) {
      for (const screen of screens.values()) {
        if (screen.setDistanceFade(1)) syncShadow(screen);
      }
      updateFacing(cx, cz);
      return;
    }
    for (const screen of screens.values()) {
      let fade: number;
      if (soloId && screen.id !== soloId) {
        fade = 0;
      } else if (screen.planarized || engaged === screen.id || transition?.targetId === screen.id) {
        fade = 1;
      } else {
        const d = screen.distanceTo(cx, cz);
        if (d >= SCREEN_VISIBLE_FAR) {
          fade = 0;
        } else {
          const c = screen.center();
          // 隔着城墙/殿宇的屏风必须收掉：CSS3D 会把它画在墙前面，看着就是"浮空纸板"
          fade = options.isOccluded?.(cx, cz, c.x, c.z)
            ? 0
            : d <= SCREEN_VISIBLE_NEAR
              ? 1
              : (SCREEN_VISIBLE_FAR - d) / (SCREEN_VISIBLE_FAR - SCREEN_VISIBLE_NEAR);
        }
      }
      if (screen.setDistanceFade(fade)) {
        syncHall(screen);
        syncShadow(screen);
      }
    }
    updateFacing(cx, cz);
  }

  /**
   * 按相机相对屏风法线的方向切换正/背面（带滞回）。
   *
   * <p>为什么要滞回：相机贴着屏风平面侧移时，dot 会在 0 附近来回抖，
   * 背板就会一帧一帧地闪。±0.12 的余弦死区相当于"必须明显转到侧面以外
   * 才算翻面"，肉眼看不到切换过程。</p>
   *
   * <p>贴脸态（planarized）恒为正面：那时相机被锁在法线方向上。</p>
   */
  function updateFacing(cx: number, cz: number): void {
    for (const screen of screens.values()) {
      if (screen.planarized) {
        screen.setFace(true);
        continue;
      }
      const c = screen.center();
      const dx = cx - c.x;
      const dz = cz - c.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1e-3) {
        continue;
      }
      const n = screen.normal();
      const cos = (n.x * dx + n.z * dz) / dist;
      if (cos > 0.12) {
        screen.setFace(true);
      } else if (cos < -0.12) {
        screen.setFace(false);
      }
    }
  }

  function render(): void {
    if (disposed) return;
    camera.updateMatrixWorld();
    updateDistanceFade();
    css3d.render(css3dScene, camera);

    /* 遮挡 pass：只在真的有屏风、且注册了遮挡实体时才画。
       全场景重画一遍代价接近翻倍，城里没屏风时完全不该付这个钱。

       try/finally 不是洁癖：camera.layers 被改成只剩遮挡层后，若 render 中途抛错
       而没有恢复，下一帧 CSS3DRenderer 的 layers.test 会全部失败，屏风会集体
       display:none——现场表现为"屏风凭空消失"，且再也不会回来。 */
    const hasOccluders = screens.size > 0 && occluderObjects.length > 0;
    if (hasOccluders) {
      const bg = scene.background;
      const mask = camera.layers.mask;
      try {
        if (!lightsTagged) {
          tagLights();
          lightsTagged = true;
        }
        scene.background = null;
        camera.layers.set(OCCLUDER_LAYER);
        /* autoClear 关掉，手动清一次：两趟 render 共用一份深度缓冲，
           第一趟写进去的屏风深度不能被第二趟清掉。 */
        occluder.autoClear = false;
        occluder.clear();
        /* 第一趟只写深度：每块屏风一张同尺寸平面（colorWrite=false）。
           第二趟画遮挡实体，depthTest 会把"比屏风远"的实体剔掉——
           于是柱子挡在屏风前时切掉它一条边，绕到屏风后面时亭子完整。 */
        occluder.render(depthScene, camera);
        occluder.render(scene, camera);
      } finally {
        occluder.autoClear = true;
        camera.layers.mask = mask;
        scene.background = bg;
      }
    } else {
      occluder.clear();
    }
  }

  function resize(w: number, h: number): void {
    css3d.setSize(w, h);
    occluder.setSize(w, h);
  }

  return {
    add,
    get: (id) => {
      const screen = screens.get(id);
      return screen ? makeHandle(screen) : null;
    },
    remove: disposeScreen,
    render,
    resize,
    isControlling: () => Boolean(engaged) || Boolean(transition),
    /* 过场在渲染之前推进：主循环的顺序是 updateCamera → renderer.render → screens.render，
       若把插值放到 render 里，这一帧的角色/相机矩阵已经用旧位置算完了，会慢一帧。 */
    updateCamera: () => {
      applyTransition(performance.now());
    },
    engagedId: () => engaged,
    setFadeEnabled: (on) => {
      fadeEnabled = on;
    },
    debugSolo: (id) => {
      soloId = id;
    },
    stats: () => ({
      screens: screens.size,
      halls: halls.wood.count,
      shadows: screenShadows.count,
      back: [...screens.values()].filter((s) => !s.isFront()).length,
      /* 每面屏风的世界位姿：e2e 要能"走到它正面/背面"去验翻面，
         光靠相机绕角色转，远处屏风的方向角根本转不过 90°。 */
      list: [...screens.values()].map((s) => {
        const c = s.center();
        return { id: s.id, x: c.x, z: c.z, facing: s.facing(), front: s.isFront() };
      }),
      /* 亭子批的渲染状态：可见性、包围球、第一个实例的世界位置。
         亭子看不见时，先看这三项就知道是"没写进去"还是"被剔除了"。 */      hallDebug: {
        visible: halls.wood.visible,
        count: halls.wood.count,
        verts: halls.wood.geometry.attributes.position?.count ?? -1,
        tileCount: halls.tile.count,
        stoneCount: halls.stone.count,
        tileVerts: halls.tile.geometry.attributes.position?.count ?? -1,
        tileVisible: halls.tile.visible,
        frustumCulled: halls.wood.frustumCulled,
        parentIsScene: halls.wood.parent === scene,
        sphere: halls.wood.boundingSphere
          ? {
              r: halls.wood.boundingSphere.radius,
              cx: halls.wood.boundingSphere.center.x,
              cz: halls.wood.boundingSphere.center.z,
            }
          : null,
        first: (() => {
          const m = new THREE.Matrix4();
          halls.wood.getMatrixAt(0, m);
          const p = new THREE.Vector3().setFromMatrixPosition(m);
          const sc = new THREE.Vector3().setFromMatrixScale(m);
          return { x: p.x, y: p.y, z: p.z, s: sc.x };
        })(),
      },
      /* 遮挡 pass 状态：注册了多少实体、深度替身画了几块、遮罩画布尺寸。
         "屏风被柱子穿透"时，先看这三项——objects 为 0 就是没注册，
         depth 为 0 就是深度替身没写进去（遮罩会把屏风整块劈黑）。 */
      occluderDebug: {
        objects: occluderObjects.length,
        depth: screenDepth.count,
        canvasW: occluder.domElement.width,
        canvasH: occluder.domElement.height,
      },
    }),
    relabelTitles,
    nearest: (x, z, radius) => {
      let best: Screen | null = null;
      let bestDist = radius;
      for (const screen of screens.values()) {
        if (screen.el.dataset.enterable !== 'true') continue;
        const c = screen.center();
        const d = Math.hypot(x - c.x, z - c.z);
        if (d < bestDist) {
          bestDist = d;
          best = screen;
        }
      }
      return best ? makeHandle(best) : null;
    },
    setOccluders,
    exit: exitScreen,
    dispose: () => {
      disposed = true;
      window.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('wheel', onWheel, true);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      for (const screen of screens.values()) {
        if (screen.planarized) unplanarize(screen);
        css3dScene.remove(screen.object);
        screen.destroy();
      }
      screens.clear();
      halls.dispose();
      depthScene.remove(screenDepth);
      screenDepth.dispose();
      depthGeo.dispose();
      depthMat.dispose();
      scene.remove(screenShadows);
      screenShadows.dispose();
      shadowGeo.dispose();
      shadowMat.map?.dispose();
      shadowMat.dispose();
      css3d.domElement.remove();
      occluder.domElement.remove();
      occluder.dispose();
    },
  };
}

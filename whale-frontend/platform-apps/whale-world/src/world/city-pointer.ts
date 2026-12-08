/**
 * 鼠标 / 触控板的三种手势（P5.2 第五十一片）：拖动转视角、滚轮变焦、右键点地寻路。
 *
 * <p>这三件事都不复杂，但**互相打断**，而打断的规则只写在代码注释里、被测不到：</p>
 *
 * <ul>
 *   <li><b>右键身兼两职</b>：按下不动是"点地寻路"，拖起来是"转视角"。区分靠累计位移
 *       6 像素——比它更小的抖动人眼也看不出镜头动过，玩家明明想点地却被当成转视角，
 *       就会觉得"右键有时候不好使"。</li>
 *   <li><b>屏风接管时不准变焦</b>：屏风铺满视野，用户在纸面外滚两下，退出屏风的瞬间
 *       镜头会突然弹到另一个距离。</li>
 *   <li><b>第一人称没有"距离"</b>：往里滚是无操作（不是坏了），往外滚就是退回第三人称
 *       ——这是玩家想"拉远看看自己"时最自然的一下。</li>
 *   <li><b>殿内不点地寻路</b>：射线打的是城外 y=0 的地面，落点在几百米外，
 *       寻路网格与室内墙盒也不是同一套，算出来的路一定走不通。</li>
 * </ul>
 *
 * <p>不碰 DOM 构造器：宿主编件、事件对象都按"最小接口"注入，所以整条手势逻辑
 * 可以在单测里用假事件推演，不需要 jsdom 去造真的 {@code PointerEvent}。</p>
 */

import * as THREE from 'three';
import { orbitDrag, orbitZoom } from './orbit';
import type { CameraMode, OrbitCam } from './orbit';

/** 判定"点击"的位移容差（像素）：小于它按点击算，不小于它按拖拽算 */
export const POINTER_CLICK_SLOP = 6;

/** 画布的位置与尺寸（`getBoundingClientRect()` 的最小切片） */
export interface PointerRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** 指针事件的最小切片 */
export interface PointerEventLike {
  button: number;
  clientX: number;
  clientY: number;
  pointerId: number;
}

/** 滚轮事件的最小切片 */
export interface WheelEventLike {
  deltaY: number;
  preventDefault: () => void;
}

/** 右键菜单事件的最小切片 */
export interface ContextMenuEventLike {
  preventDefault: () => void;
}

/**
 * 宿主编件（真实是 `HTMLCanvasElement`）。
 *
 * <p>监听器签名照抄 DOM 的 `EventListener`（而不是自定义的 `never`/`any`），
 * 这样真的 canvas 能直接传进来，不必用 `as` 把类型不匹配藏起来。</p>
 *
 * <p>指针捕获的四个方法做成可选：单测里的假宿主不实现它们，
 * 缺席时按"浏览器不支持捕获"处理，而不是抛错。</p>
 */
export interface PointerHost {
  addEventListener: (
    type: string,
    handler: (event: Event) => void,
    options?: { passive: boolean },
  ) => void;
  removeEventListener: (type: string, handler: (event: Event) => void) => void;
  getBoundingClientRect: () => PointerRect;
  setPointerCapture?: (pointerId: number) => void;
  hasPointerCapture?: (pointerId: number) => boolean;
  releasePointerCapture?: (pointerId: number) => void;
}

export interface PointerDeps {
  host: PointerHost;
  /** 取景相机：点地寻路的射线从它出发 */
  camera: THREE.Camera;
  /** 轨道参数对象**本体**（拖动与变焦就地改写它，换副本等于没改） */
  cam: OrbitCam;
  viewMode: () => CameraMode;
  /** 切第一/第三人称（第一人称往外滚就是调它） */
  toggleView: () => void;
  /** 屏风是否接管相机：接管时不准变焦，也不做点地寻路 */
  screenControlling: () => boolean;
  /** 是否在殿内：殿内不做点地寻路（城外的地面不是室内的地面） */
  indoorActive: () => boolean;
  setWalkTarget: (x: number, z: number) => void;
  /** 任何一次按下都算"用户手势"（浏览器要求手势后才能出声） */
  onGesture: () => void;
  /** 右键菜单要拦，否则游戏里右键变成"另存为图片" */
  onContextMenu?: () => void;
  /** 地面平面，默认 y=0：城内 terrainHeight 在可达范围内恒为 0 */
  groundPlane?: THREE.Plane;
}

export interface PointerControls {
  /** 摘掉全部监听（模块销毁时调用；不摘会在重进场景后重复响应） */
  dispose: () => void;
  /** 当前的拖拽状态（排障 / 断言用） */
  state: () => { dragging: boolean; dragButton: number; dragTravel: number };
  /** 单独调一次点地寻路（右键松开时内部用的就是它） */
  pick: (clientX: number, clientY: number) => void;
}

/**
 * 屏幕坐标 → 归一化设备坐标（[-1,1]，y 轴向上）。
 *
 * <p>画布尺寸为 0 时（还没布局完、或容器被 display:none）返回 null：这时算出来的
 * NDC 会把任何一点都映射到同一个方向，点地会把角色派到随机的地方。</p>
 */
export function ndcFromClient(
  rect: PointerRect,
  clientX: number,
  clientY: number,
): { x: number; y: number } | null {
  if (rect.width <= 0 || rect.height <= 0) return null;
  return {
    x: ((clientX - rect.left) / rect.width) * 2 - 1,
    y: -((clientY - rect.top) / rect.height) * 2 + 1,
  };
}

/**
 * 装手势。
 *
 * @param deps 宿主编件、相机与轨道参数、三处守卫、两处回调
 */
export function installPointerControls(deps: PointerDeps): PointerControls {
  const { host, camera, cam } = deps;
  const plane = deps.groundPlane ?? new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hit = new THREE.Vector3();

  let dragging = false;
  /** 本次按下的是哪个键：右键"按下不动"仍然是点地寻路，拖起来才是转视角 */
  let dragButton = -1;
  /** 本次拖拽累计位移（像素）：小于 {@link POINTER_CLICK_SLOP} 按"点击"算 */
  let dragTravel = 0;
  let lastPointer = { x: 0, y: 0 };

  const capture = (id: number): void => host.setPointerCapture?.(id);
  const release = (id: number): void => {
    if (host.hasPointerCapture?.(id)) host.releasePointerCapture?.(id);
  };

  const pick = (clientX: number, clientY: number): void => {
    /* 殿内不做点地寻路：射线打的是城外 y=0 的地面，落点在几百米外，
       寻路网格与室内墙盒也不是同一套，算出来的路一定走不通。 */
    if (deps.indoorActive() || deps.screenControlling()) return;
    const point = ndcFromClient(host.getBoundingClientRect(), clientX, clientY);
    if (!point) return;
    ndc.set(point.x, point.y);
    raycaster.setFromCamera(ndc, camera);
    if (!raycaster.ray.intersectPlane(plane, hit)) {
      // 视线打不到地面（相机接近平视且点在上半屏）：不动，别把落点算到身后去
      return;
    }
    deps.setWalkTarget(hit.x, hit.z);
  };

  const onPointerDown = (e: PointerEventLike): void => {
    // 拖拽本身也是用户手势，顺手解锁音频（否则第一次听到声音要等到按键）
    deps.onGesture();
    if (e.button !== 0 && e.button !== 2) return;
    dragging = true;
    dragButton = e.button;
    dragTravel = 0;
    lastPointer = { x: e.clientX, y: e.clientY };
    capture(e.pointerId);
  };

  const onPointerUp = (e: PointerEventLike): void => {
    /* 右键"点了没拖"才设目的地：拖动之后的松手是在转视角，不能顺手把角色派出去。 */
    if (e.button === 2 && dragButton === 2 && dragTravel < POINTER_CLICK_SLOP) {
      pick(e.clientX, e.clientY);
    }
    dragging = false;
    dragButton = -1;
    dragTravel = 0;
    release(e.pointerId);
  };

  const onPointerMove = (e: PointerEventLike): void => {
    if (!dragging) return;
    const dx = e.clientX - lastPointer.x;
    const dy = e.clientY - lastPointer.y;
    lastPointer = { x: e.clientX, y: e.clientY };
    dragTravel += Math.hypot(dx, dy);
    Object.assign(cam, orbitDrag(cam, dx, dy, deps.viewMode()));
  };

  const onWheel = (e: WheelEventLike): void => {
    e.preventDefault();
    /* 屏风接管相机期间不准变焦：屏风铺满视野时，用户在纸面外滚两下
       会把 cam.dist 改掉，退出屏风的瞬间镜头突然弹到另一个距离。 */
    if (deps.screenControlling()) return;
    if (deps.viewMode() === 'first') {
      /* 第一人称没有"距离"这回事：往里滚是无操作（不是坏了），往外滚就是退回
         第三人称——这是玩家想"拉远看看自己"时最自然的一下。 */
      if (e.deltaY > 0) deps.toggleView();
      return;
    }
    cam.dist = orbitZoom(cam, e.deltaY, deps.viewMode()).dist;
  };

  const onContextMenu = (e: ContextMenuEventLike): void => {
    e.preventDefault();
    deps.onContextMenu?.();
  };

  // 事件对象按最小切片声明（单测不必造真的 PointerEvent），注册时转成 DOM 的事件签名
  const asListener = <T>(fn: (e: T) => void) => fn as unknown as (e: Event) => void;
  const listeners: Array<[string, (e: Event) => void, { passive: boolean } | undefined]> = [
    ['pointerdown', asListener(onPointerDown), undefined],
    ['pointerup', asListener(onPointerUp), undefined],
    ['pointermove', asListener(onPointerMove), undefined],
    // 滚轮必须自己拦：不拦整页会跟着滚，而且 passive 下 preventDefault 无效
    ['wheel', asListener(onWheel), { passive: false }],
    ['contextmenu', asListener(onContextMenu), undefined],
  ];
  for (const [type, fn, options] of listeners) {
    if (options) host.addEventListener(type, fn, options);
    else host.addEventListener(type, fn);
  }

  return {
    dispose: () => {
      for (const [type, fn] of listeners) host.removeEventListener(type, fn);
    },
    state: () => ({ dragging, dragButton, dragTravel }),
    pick,
  };
}

// 蓝鲸城 3D 根组件
//
// 3D 已拆为独立应用（/world/，端口 8124）：不再由 2D 基座以 qiankun 加载，
// 登录态由 StandaloneRoot 注入（内存 token + 权限码），2D 与 3D 之间通过整页跳转切换。
//
// HUD 覆盖层的 DOM 与事件由 world/city.ts 托管；本组件只负责结构与生命周期：
// 挂载时 createWorld(host)，卸载时 dispose（three 场景 / 事件 / raf 全量回收）。
//
// 文案口径：静态标签走 city-terms 的 ct()（中文原文即键），随语言切换重渲染；
// **随状态变化的四块牌子（天象 / 时节 / 时辰 / 声音）与两条交互提示条留空**，
// 由 city.ts 填——React 若持有它们的 JSX 文案，语言切换重渲染会把
// "天象：雨"刷回 JSX 里的"天象：晴"，这是最难查的一类回退。

import { useEffect, useRef, useState } from 'react';
import { createWorld } from './world/city';
import { ct } from './world/city-terms';
import { getUiLanguage, languageButtonText, subscribeUiLanguage } from './world/uiLang';
import type { WorldLanguage } from './world/uiLang';
import { platformEntryUrl } from './platformEntry';

/** 独立登录后注入的会话能力 */
export interface AppProps {
  /** 读取 accessToken：有值才尝试连世界频道，否则只跑本地模拟 */
  getToken?: () => string | null;
  /** 读取权限码：缺 sys:agent:chat 时城民只回本地台词（不发必然 403 的请求） */
  getPermissions?: () => string[] | null;
}

export default function App({ getToken, getPermissions }: AppProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  // 用 ref 持有 getToken：它只被世界频道惰性调用，不该因为 props 身份变化重建整个 3D 场景
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;
  const permRef = useRef(getPermissions);
  permRef.current = getPermissions;

  /* 静态 HUD 文案跟着语言走：订阅共享偏好后重渲染一次，ct() 读的是同一份偏好，
     所以不需要把整张词表搬进 React state——切语言只是"重算一遍标签"。 */
  const [language, setLanguage] = useState<WorldLanguage>(getUiLanguage);
  useEffect(() => subscribeUiLanguage((next) => setLanguage(next)), []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return undefined;
    }
    const world = createWorld(host, {
      // 拆分后 3D 是独立应用，但城里的传送门仍需进入 2D 子应用：
      // 固定允许跳转，并改为整页跳转（pushState 只会改地址，不会加载 2D 应用）。
      poweredByQiankun: true,
      navigate: (route: string) => {
        window.location.assign(`${platformEntryUrl()}${route.replace(/^\/+/, '')}`);
      },
      getToken: () => tokenRef.current?.() ?? null,
      getPermissions: () => permRef.current?.() ?? null,
    });
    return () => world.dispose();
  }, []);

  return (
    <div className="bww-page">
      <div ref={hostRef} className="bww-scene" id="bww-scene" />
      <div className="bww-vignette" />

      {/* 屏风系统三层（S2）：与 WebGL 共用一台相机，自下而上叠放。
          屏风是真 DOM，所以能滚动、能输入；遮挡遮罩压在屏风上，
          让城里的柱子能正确切掉屏风的一角。 */}
      <div className="bww-screen-dim" id="bww-screen-dim" />
      <div className="bww-css3d-root" id="bww-css3d" />
      <div className="bww-occluder-root" id="bww-occluder" />
      <div className="bww-planar-root" id="bww-planar" />

      <div className="bww-labels" id="bww-labels" />
      {/* 同城喊话气泡层：每个气泡单独一排，按世界坐标投影到屏幕 */}
      <div className="bww-speech-layer" id="bww-speech" />

      <header className="bww-hud">
        <div className="bww-brand">
          {/* 印面是纹章，但纹章上的字也是给人读的：英文界面给 Whale，
              五字母塞不进 46px 方章，靠 data-latin 收字号 */}
          <div className="bww-seal" data-latin={language === 'en-US'}>
            {ct('鲸')}
          </div>
          <div>
            <h1>{ct('蓝鲸城')}</h1>
            <p>BlueWhale City · Digital Realm</p>
          </div>
        </div>
        <div className="bww-meta">
          {/* 时间 / 日期 / 在线人数由 city.ts 的 updateHUD 每帧重写 */}
          <div id="bww-hud-time">—</div>
          <div id="bww-hud-date">—</div>
          <div id="bww-hud-online" className="bww-hint" />
          <div className="bww-hint">{ct('皇城 · 内城 · 外城 · 八方宫署')}</div>
          {/* 按钮面只写当前语言（中 / EN），提示语才是"点了会变成什么" */}
          <button
            data-action="lang"
            className="bww-lang"
            type="button"
            title={ct(language === 'en-US' ? '切换到中文' : '切换到英文')}
            aria-label={ct(language === 'en-US' ? '切换到中文' : '切换到英文')}
          >
            {languageButtonText(language)}
          </button>
          {/* 3D 独立应用与 2D 工作台是两个入口：此处整页跳回工作台 */}
          <button
            data-action="back-to-platform"
            className="bww-lang"
            type="button"
            title={language === 'en-US' ? 'Back to workspace' : '返回工作台'}
            aria-label={language === 'en-US' ? 'Back to workspace' : '返回工作台'}
            onClick={() => window.location.assign(platformEntryUrl())}
          >
            {language === 'en-US' ? 'Workspace' : '返回'}
          </button>
        </div>
      </header>

      <div className="bww-map-panel" id="bww-map-panel">
        <div className="bww-map-head">
          <span className="bww-map-title-outdoor">{ct('城图')}</span>
          <span className="bww-map-title-indoor">{ct('殿内')}</span>
          <i>BLUEWHALE CITY</i>
        </div>
        <canvas className="bww-minimap" id="bww-minimap" width="180" height="180" />
        <div className="bww-map-legend">
          <span>
            <i className="lg-player" />
            {ct('你')}
          </span>
          <span>
            <i className="lg-npc" />
            {ct('城民')}
          </span>
          <span>
            <i className="lg-peer" />
            {ct('在线')}
          </span>
        </div>
      </div>

      {/* 委托追踪：接下的活与当前该走哪儿，挂在城图下面 */}
      <div className="bww-quest" id="bww-quest" />

      <div className="bww-pet-bubble" id="bww-pet-bubble">
        <div className="bww-who">{ct('小鲸宝')}</div>
        <div className="bww-bubble-body" id="bww-pet-text">
          ……
        </div>
      </div>

      {/* 导览进度条：只在导览中显示，写清第几站、下一站叫什么、怎么退出 */}
      <div className="bww-guide" id="bww-guide" />

      {/* 两条交互提示条留空：文案随"最近的是屏风 / 传送门 / 城门楼"变，由 city.ts 填 */}
      <div className="bww-portal-hint" id="bww-portal-hint" />

      <div className="bww-talk-hint" id="bww-talk-hint" />

      <div className="bww-help">
        <div>
          <kbd>W</kbd>
          <kbd>A</kbd>
          <kbd>S</kbd>
          <kbd>D</kbd> {ct('行走')}&ensp;<kbd>Shift</kbd> {ct('疾行')}&ensp;
          <kbd>{ct('右键')}</kbd> {ct('点地自动寻路')}&ensp;<kbd>Esc</kbd> {ct('停步')}
        </div>
        <div>
          {ct('拖拽')} {ct('转视角')}&ensp;{ct('滚轮')} {ct('远近')}&ensp;<kbd>E</kbd> {ct('传送')}
          &ensp;<kbd>Enter</kbd> {ct('入殿')}&ensp;<kbd>F</kbd> {ct('交谈')}&ensp;
          <kbd>T</kbd> {ct('问小鲸宝')}&ensp;<kbd>G</kbd> {ct('导览')}&ensp;<kbd>Q</kbd>{' '}
          {ct('喊话')}&ensp;<kbd>N</kbd> {ct('静音')}&ensp;<kbd>C</kbd> {ct('形象')}&ensp;
          <kbd>M</kbd> {ct('城图')}&ensp;<kbd>V</kbd> {ct('数据厅')}&ensp;<kbd>X</kbd>{' '}
          {ct('切视角')}&ensp;<kbd>Y</kbd> {ct('换纪年')}
          &ensp;<kbd>R</kbd> {ct('复位')}
        </div>
      </div>

      <div className="bww-toolbar">
        <button data-action="char" type="button">
          {ct('录名入城 · C')}
        </button>
        <button data-action="say" type="button">
          {ct('同城喊话 · Q')}
        </button>
        <button data-action="pet" type="button">
          {ct('问小鲸宝 · T')}
        </button>
        <button data-action="guide" type="button">
          {ct('带路导览 · G')}
        </button>
        <button data-action="map" type="button">
          {ct('城图显隐 · M')}
        </button>
        {/* 四块状态牌子留空：由 city.ts 的 refreshToolbarLabels() 按当前状态与语言填 */}
        <button data-action="weather" type="button" />
        <button data-action="season" type="button" />
        <button data-action="speed" type="button" />
        <button data-action="portal" type="button">
          {ct('传送门 · E')}
        </button>
        <button data-action="sound" type="button" />
        {/* 视角牌子同样留空：文案由 refreshToolbarLabels() 按当前模式填 */}
        <button data-action="view" type="button" />
        {/* 纪年牌子（古韵 / 霓虹）同样留空：文案与换纪由 city.ts 托管 */}
        <button data-action="theme" type="button" />
        <button data-action="reset" type="button">
          {ct('视角复位 · R')}
        </button>
      </div>

      <div className="bww-char-panel" id="bww-char-panel" />

      <div className="bww-say-panel" id="bww-say-panel" />

      <div className="bww-chat-panel" id="bww-chat-panel" />

      <div className="bww-portal-panel" id="bww-portal-panel">
        <div className="bww-panel-inner">
          <div className="bww-panel-head">
            <h2>{ct('传送门')}</h2>
            <span>PORTAL NETWORK</span>
          </div>
          <div className="bww-panel-sub">
            {ct('点卡片城内瞬移 · 点「进入」前往对应 2D 宫殿 · 也可按数字键 1–9')}
          </div>
          <div className="bww-portal-list" id="bww-portal-list" />
        </div>
      </div>

      <div className="bww-toast" id="bww-toast">
        <div id="bww-toast-title" />
        <div id="bww-toast-sub" />
      </div>

      <div className="bww-fade" id="bww-fade" />

      <div className="bww-loading" id="bww-loading">
        <div className="bww-load-inner">
          <div className="bww-load-title">{ct('蓝鲸城')}</div>
          <div className="bww-load-sub">BlueWhale City</div>
          <div className="bww-load-line" />
        </div>
      </div>
    </div>
  );
}

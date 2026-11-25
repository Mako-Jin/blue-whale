import { useEffect, useRef, useState } from 'react';
import { loadAssets } from './scene/loader';
import {
  createShowcase,
  type PresetName,
  type Quality,
  type SceneStats,
  type ShowcaseHandle,
  type TimeName,
} from './scene/world';
import { useI18n } from './i18n';
import type { MessageKey } from './i18n/messages';

// 枚举表只存词条键，渲染时 t() 现翻——存中文会冻在首屏语言（pm/form-designer 同坑）。
const TIME_KEYS: Record<TimeName, MessageKey> = {
  dusk: 'hud.time.dusk',
  day: 'hud.time.day',
  blue: 'hud.time.blue',
  night: 'hud.time.night',
};

const QUALITY_KEYS: Record<Quality, MessageKey> = {
  high: 'hud.quality.high',
  mid: 'hud.quality.mid',
  low: 'hud.quality.low',
};

const PRESET_KEYS: Record<PresetName, MessageKey> = {
  overview: 'hud.preset.overview',
  bridge: 'hud.preset.bridge',
  street: 'hud.preset.street',
  dock: 'hud.preset.dock',
  shop: 'hud.preset.shop',
  alley: 'hud.preset.alley',
  roofs: 'hud.preset.roofs',
  bank: 'hud.preset.bank',
  gate: 'hud.preset.gate',
  moon: 'hud.preset.moon',
};

export default function App(): React.ReactElement {
  const hostRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<ShowcaseHandle | null>(null);
  const { t, language, setLanguage } = useI18n();
  const [stats, setStats] = useState<SceneStats>({ fps: 0, triangles: 0, calls: 0 });
  const [time, setTime] = useState<TimeName>('dusk');
  const [preset, setPreset] = useState<PresetName>('overview');
  const [ready, setReady] = useState(false);
  // 支持 ?q=low 直接指定画质：截图脚本调参时用它换帧率，不必改代码
  const initialQuality = ((): Quality => {
    const q = new URLSearchParams(window.location.search).get('q');
    return q === 'high' || q === 'low' ? q : 'mid';
  })();
  const [quality, setQuality] = useState<Quality>(initialQuality);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return () => undefined;

    // 资产先加载再建场景：牌坊与树要走 GLB 分支，建完再替换等于重建整棵场景树。
    // disposed 兜住"加载还没回来组件就卸载"，否则渲染器会挂在 detached 节点上泄漏。
    let disposed = false;
    let handle: ShowcaseHandle | null = null;

    void loadAssets().then((assets) => {
      if (disposed) return;
      handle = createShowcase(host, { onStats: setStats, assets, quality: initialQuality });
      handleRef.current = handle;
      setReady(true);
    });

    return () => {
      disposed = true;
      handle?.dispose();
      handleRef.current = null;
    };
    // initialQuality 只从 URL 读、挂载后不变；空依赖故意只跑一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickTime = (name: TimeName) => {
    setTime(name);
    handleRef.current?.setTime(name);
  };

  const pickPreset = (name: PresetName) => {
    setPreset(name);
    handleRef.current?.setPreset(name);
  };

  const pickQuality = (q: Quality) => {
    setQuality(q);
    handleRef.current?.setQuality(q);
  };

  return (
    <div className="sc-page">
      <div className="sc-stage" ref={hostRef} />
      {ready ? null : <div className="sc-loading">{t('shell.loading')}</div>}

      <div className="sc-hud">
        <div className="sc-hud-row">
          <span className="sc-hud-key">FPS</span>
          <span className="sc-hud-val">{stats.fps}</span>
        </div>
        <div className="sc-hud-row">
          <span className="sc-hud-key">{t('hud.stat.triangles')}</span>
          <span className="sc-hud-val">{(stats.triangles / 1000).toFixed(1)}k</span>
        </div>
        <div className="sc-hud-row">
          <span className="sc-hud-key">Drawcall</span>
          <span className="sc-hud-val">{stats.calls}</span>
        </div>
      </div>

      <div className="sc-title">
        <div className="sc-title-main">{t('shell.titleMain')}</div>
        <div className="sc-title-sub">{t('shell.titleSub')}</div>
      </div>

      <div className="sc-bar">
        <div className="sc-group">
          {(Object.keys(TIME_KEYS) as TimeName[]).map((k) => (
            <button
              key={k}
              type="button"
              className={`sc-btn${time === k ? ' is-on' : ''}`}
              onClick={() => pickTime(k)}
            >
              {t(TIME_KEYS[k])}
            </button>
          ))}
        </div>
        <div className="sc-sep" />
        <div className="sc-group">
          {(Object.keys(PRESET_KEYS) as PresetName[]).map((k) => (
            <button
              key={k}
              type="button"
              className={`sc-btn${preset === k ? ' is-on' : ''}`}
              onClick={() => pickPreset(k)}
            >
              {t(PRESET_KEYS[k])}
            </button>
          ))}
        </div>
        <div className="sc-sep" />
        <div className="sc-group">
          <span className="sc-bar-label">{t('hud.qualityLabel')}</span>
          {(Object.keys(QUALITY_KEYS) as Quality[]).map((k) => (
            <button
              key={k}
              type="button"
              className={`sc-btn${quality === k ? ' is-on' : ''}`}
              onClick={() => pickQuality(k)}
            >
              {t(QUALITY_KEYS[k])}
            </button>
          ))}
        </div>
        <div className="sc-sep" />
        <div className="sc-group">
          {/* 独立站点没有基座切换器：按钮显示目标语言的自称（endonym），
              英文态下的「中文」是刻意保留的语言自称，与共享包 EN_ENDONYMS 同口径 */}
          <button
            type="button"
            data-action="lang"
            className="sc-btn"
            onClick={() => setLanguage(language === 'en-US' ? 'zh-CN' : 'en-US')}
          >
            {language === 'en-US' ? t('language.zh-CN') : 'EN'}
          </button>
        </div>
      </div>
    </div>
  );
}

// 城名与城内文案词表单测：钉死中文原样、英文查表、拼接串逐段解析、殿名按 nodeKey 取。
// 词表完整性（覆盖全部节点、无空译文、译文无中文、模板占位符两侧一致）也在这里兜一层。

import { afterEach, describe, expect, it, vi } from 'vitest';

import { UI_LANG_STORAGE_KEY } from '@bluewhale/whale-auth';
import rawCityLayout from './city-layout.json';
import {
  CITY_NODE_LABELS,
  CITY_TEMPLATES,
  CITY_TERMS,
  cityName,
  citySub,
  ct,
  ctf,
  guideLine,
} from './city-terms';

type Listener = (event: Event) => void;

/** 只桩掉语言偏好读取所需的两个宿主对象（词条本身是纯函数） */
function stubLanguage(stored: string | null) {
  const store = new Map<string, string>();
  if (stored) {
    store.set(UI_LANG_STORAGE_KEY, stored);
  }
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  });

  const listeners = new Map<string, Set<Listener>>();
  vi.stubGlobal('window', {
    addEventListener: (type: string, listener: Listener) => {
      if (!listeners.has(type)) {
        listeners.set(type, new Set());
      }
      listeners.get(type)!.add(listener);
    },
    removeEventListener: (type: string, listener: Listener) => {
      listeners.get(type)?.delete(listener);
    },
    dispatchEvent: (event: Event) => {
      listeners.get(event.type)?.forEach((listener) => listener(event));
      return true;
    },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ct', () => {
  it('中文界面原样返回，即使词表里有译文', () => {
    stubLanguage(null);
    expect(ct('声：静')).toBe('声：静');
    expect(ct('户部 · 采购台账')).toBe('户部 · 采购台账');
  });

  it('英文界面固定词查表', () => {
    stubLanguage('en-US');
    expect(ct('声：静')).toBe('Muted');
    expect(ct('雾')).toBe('Fog');
    expect(ct('午')).toBe('Wu');
  });

  it('拼接串逐段解析：殿名走城名表、页名走屏风页词表', () => {
    stubLanguage('en-US');
    expect(ct('户部 · 采购台账')).toBe('Ministry of Revenue · Purchase ledger');
    expect(ct('数枢殿 · 总控')).toBe('Hall of the Pivot · Command center');
  });

  it('历史写法（工部坊）与布局名（工部）解析到同一个英文名', () => {
    stubLanguage('en-US');
    expect(ct('工部')).toBe('Ministry of Works');
    expect(ct('工部坊 · 生产工单')).toBe('Ministry of Works · Production order');
  });

  it('未收录文案回落中文原文，不返回空串', () => {
    stubLanguage('en-US');
    expect(ct('这条文案故意没有词条')).toBe('这条文案故意没有词条');
    expect(ct('')).toBe('');
  });
});

describe('ctf', () => {
  it('英文界面整句换模板并填充占位符', () => {
    stubLanguage('en-US');
    expect(ctf('导览 {step}/{total}', { step: 2, total: 9 })).toBe('Tour 2/9');
    expect(ctf('已传送至 · {name}', { name: 'Ministry of Revenue' })).toBe(
      'Teleported to · Ministry of Revenue',
    );
  });

  it('中文界面直接用原文模板，行为与加 i18n 之前一致', () => {
    stubLanguage(null);
    expect(ctf('导览 {step}/{total}', { step: 2, total: 9 })).toBe('导览 2/9');
  });

  it('占位符缺值时填空串，不把 undefined 印到屏上', () => {
    stubLanguage('en-US');
    expect(ctf('下一站 · {name}', {})).toBe('Next · ');
  });
});

describe('cityName / citySub', () => {
  it('中文界面返回布局里的中文名', () => {
    stubLanguage(null);
    expect(cityName('hubu-hall', '户部')).toBe('户部');
    expect(citySub('hubu-hall', 'ERP · 企业资源')).toBe('ERP · 企业资源');
  });

  it('英文界面按 nodeKey 取英文名，不依赖中文名', () => {
    stubLanguage('en-US');
    expect(cityName('hubu-hall', '户部')).toBe('Ministry of Revenue');
    expect(citySub('hubu-hall', 'ERP · 企业资源')).toBe('ERP · Enterprise resources');
  });

  it('未登记的节点回落原文，不显示 nodeKey', () => {
    stubLanguage('en-US');
    expect(cityName('nope-hall', '未知殿')).toBe('未知殿');
  });
});

describe('guideLine', () => {
  it('收录的殿给英文讲解词', () => {
    stubLanguage('en-US');
    expect(guideLine('hubu-hall', '这里是户部……', 'Ministry of Revenue', 'ERP')).toContain(
      'Ministry of Revenue',
    );
  });

  it('未收录的殿用英文句式现拼，不把中文塞进英文句子', () => {
    stubLanguage('en-US');
    const line = guideLine('wenku-stage', '这里是文库……', 'Archive Vault', 'ARCHIVE · Archival');
    expect(line).toBe('This is the Archive Vault, in charge of Archival.');
  });

  it('中文界面原样返回中文讲解词', () => {
    stubLanguage(null);
    expect(guideLine('hubu-hall', '这里是户部……', '户部', 'ERP')).toBe('这里是户部……');
  });
});

describe('词表自身', () => {
  it('city-layout.json 的每个节点都有英文名与副题', () => {
    const data = rawCityLayout as unknown as { buildings: Array<{ nodeKey: string }> };
    const missing = data.buildings
      .map((node) => node.nodeKey)
      .filter((key) => !CITY_NODE_LABELS[key]);
    expect(missing).toEqual([]);
  });

  it('没有空译文、英文译文里不含中文', () => {
    const cjk = /[\u4e00-\u9fff]/;
    for (const [key, label] of Object.entries(CITY_NODE_LABELS)) {
      expect(label.name.trim(), key).not.toBe('');
      expect(label.sub.trim(), key).not.toBe('');
      expect(cjk.test(label.name), `${key} -> ${label.name}`).toBe(false);
      expect(cjk.test(label.sub), `${key} -> ${label.sub}`).toBe(false);
    }
    for (const [zh, en] of Object.entries(CITY_TERMS)) {
      expect(en.trim(), zh).not.toBe('');
      expect(cjk.test(en), `${zh} -> ${en}`).toBe(false);
    }
  });

  it('模板的占位符两侧一致，避免英文漏参数', () => {
    for (const [zh, en] of Object.entries(CITY_TEMPLATES)) {
      const slots = (text: string) => (text.match(/\{(\w+)\}/g) ?? []).sort();
      expect(slots(en), `${zh} -> ${en}`).toEqual(slots(zh));
    }
  });
});

describe('屋内面板与实体牌面', () => {
  it('中文界面下这些文案逐字不变（不影响既有中文体验）', () => {
    stubLanguage(null);
    expect(ct('录 名 入 城')).toBe('录 名 入 城');
    expect(ct('上一厅')).toBe('上一厅');
    expect(ct('见过主公。')).toBe('见过主公。');
    expect(ct('报 警')).toBe('报 警');
  });

  it('英文界面下角色面板与喊话面板的固定词查表', () => {
    stubLanguage('en-US');
    expect(ct('录 名 入 城')).toBe('ENTRY RECORD');
    expect(ct('束发')).toBe('Topknot');
    expect(ct('佩玉')).toBe('Jade');
    expect(ct('保存 · 入城')).toBe('Save · Enter');
    expect(ct('同城喊话')).toBe('City call');
    expect(ct('见过主公。')).toBe('Greetings, my lord.');
    expect(ct('说一句（回车发出）')).toBe('Say something (Enter to send)');
  });

  it('数据厅与牌坊的状态词共用一套，六个状态都有英文', () => {
    stubLanguage('en-US');
    for (const zh of ['待问', '问询中', '在案', '陈旧', '无凭据', '未接通']) {
      expect(ct(zh), zh).not.toBe(zh);
      expect(ct(zh), zh).not.toMatch(/[\u4e00-\u9fff]/);
    }
  });

  it('牌面与面板的带参模板换序后仍能填空', () => {
    stubLanguage('en-US');
    expect(ctf('{count} 次采样', { count: 7 })).toBe('7 samples');
    expect(ctf('峰值 {max}', { max: 42 })).toBe('Peak 42');
    expect(ctf('已取色：肤 {skin} · 衣 {robe}', { skin: '#111', robe: '#222' })).toBe(
      'Colors picked — skin #111 · robe #222',
    );
  });

  it('影戏院片名有英文（幕布上每帧重画）', () => {
    stubLanguage('en-US');
    expect(ct('《归潮》')).toBe('Returning Tide');
    expect(ct('《鲸背上的城》')).toBe('The City on the Whale’s Back');
  });
});

describe('殿坊副题片段', () => {
  it('布局数据的 `缩写 · 中文说明` 两段都能翻（数据厅匾额副题）', () => {
    stubLanguage('en-US');
    expect(ct('ERP · 企业资源')).toBe('ERP · Enterprise resources');
    expect(ct('TWIN · 星象与孪生')).toBe('TWIN · Astronomy & twins');
  });

  it('中文界面原样返回，不做二次加工', () => {
    stubLanguage(null);
    expect(ct('ERP · 企业资源')).toBe('ERP · 企业资源');
  });
});

describe('环境与联机层', () => {
  it('城界面能查到屏风词表的状态词（舆图与屏风页共用一份）', () => {
    stubLanguage('en-US');
    expect(ct('无此殿凭据')).toBe('No credential');
  });

  it('地面舆图的题记、指北与空图说明都有英文', () => {
    stubLanguage('en-US');
    expect(ct('舆图司 · 疆界图')).toBe('Yutu Office · Territory map');
    expect(ct('北')).toBe('N');
    expect(ct('舆图未收')).toBe('Map not received');
    expect(ct('尚无围栏 · 空图')).toBe('No fences yet · empty map');
    expect(ctf('共 {count} 围 · 按真实经纬度缩绘', { count: 12 })).toBe(
      '12 fences · drawn to true lat/long',
    );
  });

  it('系统起的假路人与默认名跟语言走，真人昵称查不到词条就原样保留', () => {
    stubLanguage('en-US');
    expect(ct('云中客')).toBe('Cloudfarer');
    expect(ct('无名氏')).toBe('Nameless');
    expect(ct('行者')).toBe('Wanderer');
    expect(ct('张三')).toBe('张三');
  });

  it('喊话气泡的发言人标签与本地闲话有英文', () => {
    stubLanguage('en-US');
    expect(ct('我')).toBe('Me');
    expect(ct('主公万安。')).toBe('Peace be with you, my lord.');
    expect(ct('这雨要下到几时…')).toBe('How long will this rain last…');
  });

  it('语言切换按钮的提示语说明"点了会变成什么"', () => {
    stubLanguage('en-US');
    expect(ct('切换到中文')).toBe('Switch to Chinese');
    expect(ct('切换到英文')).toBe('Switch to English');
    stubLanguage(null);
    expect(ct('切换到英文')).toBe('切换到英文');
  });

  it('屏风脚注三种态都有英文（贴脸 / 未贴脸 / 未接入）', () => {
    stubLanguage('en-US');
    expect(ct('或点击进入')).toBe('or click to enter');
    expect(ct('退出屏风 · 内容可滚动')).toBe('Leave the screen · content scrolls');
    expect(ct('尚未接入')).toBe('Not connected yet');
  });
});

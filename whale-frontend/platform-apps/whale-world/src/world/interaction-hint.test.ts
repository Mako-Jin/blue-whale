import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UI_LANG_STORAGE_KEY } from '@bluewhale/whale-auth';
import { pickInteractionHint, type InteractionHintInput } from './interaction-hint';

const EMPTY: InteractionHintInput = {
  controlling: false,
  indoor: false,
  screenTitle: null,
  classicTitle: null,
  mailTitle: null,
  teaTitle: null,
  farmTitle: null,
  deskTitle: null,
  lampTitle: null,
  incenseTitle: null,
  hallName: null,
  portalName: null,
  gate: null,
};

describe('interaction-hint', () => {
  beforeEach(() => {
    const store = new Map<string, string>([[UI_LANG_STORAGE_KEY, 'zh-CN']]);
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    });
  });

  it('屏风页接管视角时全部隐藏', () => {
    const hint = pickInteractionHint({
      ...EMPTY,
      controlling: true,
      screenTitle: '河工图',
      hallName: '户部',
    });
    expect(hint).toEqual({ show: false, html: '' });
  });

  it('殿内只报阅卷/出殿，传送门与城门楼一律不出现', () => {
    const screen = pickInteractionHint({ ...EMPTY, indoor: true, screenTitle: '河工图' });
    expect(screen.show).toBe(true);
    expect(screen.html).toContain('阅卷');
    expect(screen.html).toContain('河工图');

    const empty = pickInteractionHint({ ...EMPTY, indoor: true, portalName: '南薰門' });
    expect(empty.html).toContain('出殿');
    expect(empty.html).not.toContain('传送门');
  });

  it('屏风与殿门槛同时命中时合并成一条（不抢提示）', () => {
    const hint = pickInteractionHint({ ...EMPTY, screenTitle: '河工图', hallName: '户部' });
    expect(hint.html).toContain('点击进入');
    // 合并后只留"按 Enter 入殿"，不再重复殿名（殿名留给入殿那一条）
    expect(hint.html).toContain('Enter');
    expect(hint.html).not.toContain('户部');
  });

  it('殿门槛内压着传送门时并列写出来（户部实测只差 2.5 米）', () => {
    const withPortal = pickInteractionHint({ ...EMPTY, hallName: '户部', portalName: '南薰門' });
    expect(withPortal.html).toContain('入殿');
    expect(withPortal.html).toContain('打开传送门');
    const without = pickInteractionHint({ ...EMPTY, hallName: '户部' });
    expect(without.html).not.toContain('打开传送门');
  });

  it('传送门优先于城门楼；都没有则隐藏', () => {
    const gate = { lead: '按 <b>E</b> 过门', name: '望江門' };
    const portal = pickInteractionHint({ ...EMPTY, portalName: '南薰門', gate });
    expect(portal.html).toContain('打开传送门');
    expect(portal.html).not.toContain('过门');

    const onlyGate = pickInteractionHint({ ...EMPTY, gate });
    expect(onlyGate.show).toBe(true);
    expect(onlyGate.html).toContain('望江門');

    expect(pickInteractionHint(EMPTY)).toEqual({ show: false, html: '' });
  });

  it('农庄院门内的农事册木牌提示查看', () => {
    const hint = pickInteractionHint({ ...EMPTY, farmBoardTitle: '农事册' });
    expect(hint.show).toBe(true);
    expect(hint.html).toContain('查看');
    expect(hint.html).toContain('农事册');
  });

  it('学园阅读案提示翻阅，面板打开后改为收起；屏风仍然优先', () => {
    const read = pickInteractionHint({ ...EMPTY, classicTitle: '蓝鲸城志' });
    expect(read.show).toBe(true);
    expect(read.html).toContain('翻阅');
    expect(read.html).toContain('蓝鲸城志');

    const close = pickInteractionHint({
      ...EMPTY,
      classicTitle: '蓝鲸城志',
      classicOpen: true,
    });
    expect(close.html).toContain('收起');

    const screenWins = pickInteractionHint({
      ...EMPTY,
      screenTitle: '河工图',
      classicTitle: '蓝鲸城志',
    });
    expect(screenWins.html).toContain('河工图');
    expect(screenWins.html).not.toContain('蓝鲸城志');
  });

  it('殿内灯架按当前灯态提示拨暗/拨亮，屏风仍然优先', () => {
    const dim = pickInteractionHint({ ...EMPTY, indoor: true, lampTitle: '灯架', lampOn: true });
    expect(dim.show).toBe(true);
    expect(dim.html).toContain('拨暗');
    expect(dim.html).toContain('灯架');

    const light = pickInteractionHint({ ...EMPTY, indoor: true, lampTitle: '灯架', lampOn: false });
    expect(light.html).toContain('拨亮');

    const screenWins = pickInteractionHint({
      ...EMPTY,
      indoor: true,
      lampTitle: '灯架',
      screenTitle: '河工图',
    });
    expect(screenWins.html).toContain('河工图');
    expect(screenWins.html).not.toContain('灯架');
  });

  it('殿内香炉按香态提示添香/熄香，灯架与屏风仍然优先', () => {
    const light = pickInteractionHint({
      ...EMPTY,
      indoor: true,
      incenseTitle: '香炉',
      incenseOn: false,
    });
    expect(light.html).toContain('添香');
    expect(light.html).toContain('香炉');

    const out = pickInteractionHint({
      ...EMPTY,
      indoor: true,
      incenseTitle: '香炉',
      incenseOn: true,
    });
    expect(out.html).toContain('熄香');

    const lampWins = pickInteractionHint({
      ...EMPTY,
      indoor: true,
      incenseTitle: '香炉',
      lampTitle: '灯架',
    });
    expect(lampWins.html).toContain('灯架');
    expect(lampWins.html).not.toContain('香炉');

    const screenWins = pickInteractionHint({
      ...EMPTY,
      indoor: true,
      incenseTitle: '香炉',
      screenTitle: '河工图',
    });
    expect(screenWins.html).toContain('河工图');
    expect(screenWins.html).not.toContain('香炉');
  });

  it('驿馆信匣提示寄信，面板打开后改为收起；典籍与屏风仍然优先', () => {
    const send = pickInteractionHint({ ...EMPTY, mailTitle: '驿馆信匣' });
    expect(send.show).toBe(true);
    expect(send.html).toContain('寄信');
    expect(send.html).toContain('驿馆信匣');

    const close = pickInteractionHint({ ...EMPTY, mailTitle: '驿馆信匣', mailOpen: true });
    expect(close.html).toContain('收起');

    const classicWins = pickInteractionHint({
      ...EMPTY,
      mailTitle: '驿馆信匣',
      classicTitle: '蓝鲸城志',
    });
    expect(classicWins.html).toContain('蓝鲸城志');
    expect(classicWins.html).not.toContain('驿馆信匣');

    const screenWins = pickInteractionHint({
      ...EMPTY,
      mailTitle: '驿馆信匣',
      screenTitle: '河工图',
    });
    expect(screenWins.html).toContain('河工图');
    expect(screenWins.html).not.toContain('驿馆信匣');
  });

  it('殿内耳房小案提示翻档；屏风仍然优先', () => {
    const desk = pickInteractionHint({ ...EMPTY, deskTitle: '耳房旧档' });
    expect(desk.show).toBe(true);
    expect(desk.html).toContain('翻档');
    expect(desk.html).toContain('耳房旧档');

    const screenWins = pickInteractionHint({
      ...EMPTY,
      deskTitle: '耳房旧档',
      screenTitle: '河工图',
    });
    expect(screenWins.html).toContain('河工图');
    expect(screenWins.html).not.toContain('耳房旧档');
  });

  it('茶楼二层茶桌提示喝茶；信匣与屏风仍然优先', () => {
    const tea = pickInteractionHint({ ...EMPTY, teaTitle: '茶桌' });
    expect(tea.show).toBe(true);
    expect(tea.html).toContain('喝茶');
    expect(tea.html).toContain('茶桌');

    const mailWins = pickInteractionHint({ ...EMPTY, teaTitle: '茶桌', mailTitle: '驿馆信匣' });
    expect(mailWins.html).toContain('驿馆信匣');
    expect(mailWins.html).not.toContain('茶桌');

    const screenWins = pickInteractionHint({ ...EMPTY, teaTitle: '茶桌', screenTitle: '河工图' });
    expect(screenWins.html).toContain('河工图');
    expect(screenWins.html).not.toContain('茶桌');
  });
});

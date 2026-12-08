/**
 * 世界总状态 / 喊话 / 声景调试探针（P5.2 第四十六片）。
 *
 * <p>`__bwwDebug` 是几乎每个 e2e 脚本第一个调用的探针，所以用例逐字段钉死它的形状；
 * 另外三支（喊话 / 气泡 / 声音）钉的是"转发到位"与"气泡选择器别改错"。</p>
 */
import { describe, expect, it } from 'vitest';
import { installWorldProbes } from './city-debug-world';

const PROBE_NAMES = ['__bwwDebug', '__bwwSay', '__bwwSpeeches', '__bwwAudio', '__bwwSound'];

function harness() {
  const calls: string[] = [];
  const player = { pos: { x: 12.345, z: -6.789 }, yaw: 1.2345 };
  let muted = false;
  const speeches = ['见过主公。', ''];

  const target: Record<string, unknown> = { keepMe: true };
  const names = installWorldProbes(target, {
    player,
    npcCount: () => 24,
    peerCount: () => 2,
    profile: () => ({ name: '听风人', robe: '#2b4a63' }),
    brainMode: () => 'local',
    brainReason: () => 'AI 未接入',
    chat: () => ({ open: true, persona: 'guard-han' }),
    onlineMode: () => 'solo',
    renderScopeReport: () => ({ hidden: 20, restored: 0 }),
    say: (text) => {
      calls.push(`say:${text}`);
      return true;
    },
    speechRoot: () => ({
      querySelectorAll: (selector: string) => {
        calls.push(`query:${selector}`);
        return speeches.map((text) => ({ textContent: text }));
      },
    }),
    audio: {
      isReady: () => true,
      isMuted: () => muted,
      stageGain: () => 0.42,
    },
    groundAt: (x, z) => {
      calls.push(`ground:${x},${z}`);
      return 'stone';
    },
    toggleSound: () => {
      muted = !muted;
      calls.push(`sound:${muted}`);
      return muted;
    },
  });

  return {
    target: target as Record<string, (...args: unknown[]) => unknown>,
    names,
    calls,
    player,
  };
}

describe('世界探针安装', () => {
  it('挂齐五支探针，名字不变，且不动目标上已有的键', () => {
    const h = harness();
    expect(h.names).toEqual(PROBE_NAMES);
    for (const name of PROBE_NAMES) {
      expect(typeof h.target[name]).toBe('function');
    }
    expect(h.target.keepMe).toBe(true);
  });
});

describe('__bwwDebug', () => {
  it('十个字段一个不少，坐标两位小数', () => {
    const h = harness();
    expect(h.target.__bwwDebug()).toEqual({
      x: 12.35,
      z: -6.79,
      yaw: 1.23,
      npcs: 24,
      peers: 2,
      profile: { name: '听风人', robe: '#2b4a63' },
      brainMode: 'local',
      brainReason: 'AI 未接入',
      chat: { open: true, persona: 'guard-han' },
      online: 'solo',
      renderScope: { hidden: 20, restored: 0 },
    });
  });

  it('档案是拷出去的快照，脚本改它不会污染真人档', () => {
    const h = harness();
    const first = (h.target.__bwwDebug() as { profile: Record<string, unknown> }).profile;
    first.name = '被改了';
    expect((h.target.__bwwDebug() as { profile: { name: string } }).profile.name).toBe('听风人');
  });

  it('玩家挪位后读数跟着变（不是安装时的快照）', () => {
    const h = harness();
    h.player.pos.x = -3.5;
    h.player.pos.z = 100;
    h.player.yaw = -0.5;
    expect(h.target.__bwwDebug()).toMatchObject({ x: -3.5, z: 100, yaw: -0.5 });
  });
});

describe('__bwwSay / __bwwSpeeches', () => {
  it('喊话原样交给通道', () => {
    const h = harness();
    expect(h.target.__bwwSay('城中可还太平？')).toBe(true);
    expect(h.calls).toEqual(['say:城中可还太平？']);
  });

  it('读屏幕上已渲染的气泡（含空串的那一条也要保留，脚本按下标对齐）', () => {
    const h = harness();
    expect(h.target.__bwwSpeeches()).toEqual(['见过主公。', '']);
    expect(h.calls).toEqual(['query:#bww-speech .bww-speech']);
  });
});

describe('__bwwAudio / __bwwSound', () => {
  it('声景读解锁 / 静音 / 脚下地面 / 乐坊增益，地面判定用玩家此刻坐标', () => {
    const h = harness();
    expect(h.target.__bwwAudio()).toEqual({
      ready: true,
      muted: false,
      ground: 'stone',
      stageGain: 0.42,
    });
    expect(h.calls).toEqual(['ground:12.345,-6.789']);
  });

  it('声音开关返回切换后的状态', () => {
    const h = harness();
    expect(h.target.__bwwSound()).toBe(true);
    expect(h.target.__bwwSound()).toBe(false);
    expect((h.target.__bwwAudio() as { muted: boolean }).muted).toBe(false);
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fetchFarmNeighbors,
  fetchPlayerFarm,
  helpWaterNeighbor,
  stealFromNeighbor,
  streamFarmEvents,
  toPlotStates,
} from './farm-api';

/** 用内存流模拟 SSE 响应体 */
function sseResponse(frames: string[]): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const frame of frames) controller.enqueue(encoder.encode(frame));
      controller.close();
    },
  });
  return new Response(stream, { status: 200 });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('streamFarmEvents', () => {
  it('解析 state-changed 版本号，忽略 ready / 心跳 / 坏帧与跨块帧', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        sseResponse([
          'event: ready\ndata: {"userId":1}\n\n',
          ': ping\n\n',
          'event: state-changed\ndata: {"stateVersion":"5","serverTime":1}\n\n',
          'event: state-changed\ndata: {"stateVersion":7}\n\n',
          'event: state-changed\ndata: not-json\n\n',
          // 一帧被拆到两次 read 里：解析必须等分隔符到齐
          'event: state-changed\ndata: {"stateVersion":"9"}\n',
          '\n',
        ]),
      ),
    );
    const versions: number[] = [];
    await streamFarmEvents('t', (version) => versions.push(version), new AbortController().signal);
    expect(versions).toEqual([5, 7, 9]);
  });

  it('HTTP 非 2xx 时抛错，交给调用方退避重连', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 503 })),
    );
    await expect(
      streamFarmEvents('t', () => undefined, new AbortController().signal),
    ).rejects.toThrow('HTTP 503');
  });
});

/** 统一响应体 JSON */
function envelope(data: unknown): Response {
  return new Response(JSON.stringify({ code: 0, data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('农庄联机接口', () => {
  it('邻居列表与围观状态按 /farm/v1 路径读取', async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        calls.push(url);
        if (url.endsWith('/neighbors')) {
          return envelope([{ playerId: '1002' }]);
        }
        return envelope({
          playerId: '1002',
          season: 0,
          stateVersion: 3,
          plots: [],
          crops: [],
        });
      }),
    );

    const neighbors = await fetchFarmNeighbors('t');
    expect(neighbors).toEqual([{ playerId: '1002' }]);
    const state = await fetchPlayerFarm('t', 1002);
    expect(state.stateVersion).toBe(3);
    expect(calls).toEqual(['/farm/v1/neighbors', '/farm/v1/players/1002/state']);
  });

  it('帮浇与偷菜携带期望版本并解析返回', async () => {
    const bodies: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        bodies.push(JSON.parse(String(init?.body)));
        if (_url.endsWith('/steal')) {
          return envelope({ cropCode: 'qingcai', amount: 1, state: { stateVersion: 9 } });
        }
        return envelope({ stateVersion: 8 });
      }),
    );

    await helpWaterNeighbor('t', 1002, 3, 7);
    const stolen = await stealFromNeighbor('t', 1002, 3, 7);
    expect(bodies).toEqual([{ expectedVersion: 7 }, { expectedVersion: 7 }]);
    expect(stolen).toEqual({ cropCode: 'qingcai', amount: 1, state: { stateVersion: 9 } });
  });

  it('toPlotStates 同步偷取 / 帮浇字段并忽略越界下标', () => {
    const plots = toPlotStates([
      {
        index: 1,
        cropCode: 'qingcai',
        plantedAt: 1000,
        wateredAt: null,
        watered: false,
        stolenAmount: 2,
        helpedWatered: true,
        growthMs: 0,
        totalMs: 1000,
        progress: 0.5,
        stage: 'sprout',
        paused: false,
        ripe: false,
      },
      {
        index: 99,
        cropCode: 'qingcai',
        plantedAt: 1000,
        wateredAt: null,
        watered: false,
        growthMs: 0,
        totalMs: 1000,
        progress: 0,
        stage: 'empty',
        paused: false,
        ripe: false,
      },
    ]);
    expect(plots).toHaveLength(32);
    expect(plots[1]).toMatchObject({
      cropId: 'qingcai',
      helpedWatered: true,
      stolenAmount: 2,
      serverStage: 'sprout',
    });
  });
});

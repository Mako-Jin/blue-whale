import { afterEach, describe, expect, it, vi } from 'vitest';
import { streamFarmEvents } from './farm-api';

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

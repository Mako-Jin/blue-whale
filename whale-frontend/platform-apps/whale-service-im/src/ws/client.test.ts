// WS 客户端单测：一次性 ticket 握手、心跳、半开连接检测、旧连接回调隔离

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ImSocket, type ImFrame } from './client';

/** 可控的 WebSocket 替身：不联网，由用例手动推进状态与帧 */
class FakeWebSocket {
  static readonly CONNECTING = 0;

  static readonly OPEN = 1;

  static readonly CLOSING = 2;

  static readonly CLOSED = 3;

  static instances: FakeWebSocket[] = [];

  readonly url: string;

  readyState = FakeWebSocket.CONNECTING;

  sent: string[] = [];

  onmessage: ((event: { data: string }) => void) | null = null;

  onopen: (() => void) | null = null;

  onerror: (() => void) | null = null;

  onclose: (() => void) | null = null;

  constructor(url: string) {
    this.url = url;
    FakeWebSocket.instances.push(this);
  }

  /** 协议层发送（心跳） */
  send(data: string): void {
    this.sent.push(data);
  }

  /** 关闭：不自动派发 onclose，便于用例模拟「回调晚到」 */
  close(): void {
    this.readyState = FakeWebSocket.CLOSED;
  }

  /** 模拟握手成功 */
  open(): void {
    this.readyState = FakeWebSocket.OPEN;
    this.onopen?.();
  }

  /** 模拟服务端推帧 */
  emit(frame: ImFrame): void {
    this.onmessage?.({ data: JSON.stringify(frame) });
  }
}

describe('ImSocket', () => {
  beforeEach(() => {
    FakeWebSocket.instances = [];
    vi.stubGlobal('WebSocket', FakeWebSocket);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** 建连并等到 WebSocket 实例产生 */
  async function connect(): Promise<{ socket: ImSocket; ws: FakeWebSocket; frames: ImFrame[] }> {
    const frames: ImFrame[] = [];
    const socket = new ImSocket({
      getTicket: async () => 'ticket-1',
      onFrame: (frame) => frames.push(frame),
      onReconnect: () => undefined,
    });
    socket.connect();
    await vi.advanceTimersByTimeAsync(0);
    return { socket, ws: FakeWebSocket.instances[0], frames };
  }

  it('ready 帧前不发心跳，ready 后按「建议间隔的一半」发 ping', async () => {
    const { ws } = await connect();
    ws.open();
    ws.emit({ type: 'ready', heartbeatSeconds: 30 });

    await vi.advanceTimersByTimeAsync(14_000);
    expect(ws.sent).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(1_000);
    expect(ws.sent).toEqual([JSON.stringify({ type: 'ping' })]);
  });

  it('持续收到 pong 时连接保持', async () => {
    const { socket, ws } = await connect();
    ws.open();
    ws.emit({ type: 'ready', heartbeatSeconds: 30 });

    for (let i = 0; i < 6; i++) {
      await vi.advanceTimersByTimeAsync(15_000);
      ws.emit({ type: 'pong' });
    }

    expect(ws.sent.length).toBe(6);
    expect(ws.readyState).toBe(FakeWebSocket.OPEN);
    expect((socket as unknown as { ws: FakeWebSocket | null }).ws).toBe(ws);
  });

  it('连续 3 个心跳间隔无回帧时判定半开连接并主动关闭以触发重连', async () => {
    const { ws } = await connect();
    ws.open();
    ws.emit({ type: 'ready', heartbeatSeconds: 30 });

    /* 只发 ping，不回 pong：60s 后必须自己 close，而不是永远「假装在线」 */
    await vi.advanceTimersByTimeAsync(60_000);
    expect(ws.readyState).toBe(FakeWebSocket.CLOSED);

    /* 浏览器随后派发 onclose，客户端按退避重连 */
    ws.onclose?.();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(FakeWebSocket.instances).toHaveLength(2);
  });

  it('旧连接的 onclose 晚到时不覆盖新连接、也不重复重连', async () => {
    const { socket } = await connect();
    const first = FakeWebSocket.instances[0];
    first.open();

    /* 主动关闭后立刻重连：旧 socket 的回调由浏览器稍后异步派发 */
    socket.close();
    socket.connect();
    await vi.advanceTimersByTimeAsync(0);
    const second = FakeWebSocket.instances[1];
    second.open();
    expect(second).not.toBe(first);

    first.readyState = FakeWebSocket.CLOSED;
    first.onclose?.();

    const internal = socket as unknown as { ws: FakeWebSocket | null };
    expect(internal.ws).toBe(second);
  });

  it('主动 close 后不再自动重连', async () => {
    const { socket, ws } = await connect();
    ws.open();

    socket.close();
    ws.readyState = FakeWebSocket.CLOSED;
    ws.onclose?.();

    await vi.advanceTimersByTimeAsync(60_000);
    expect(FakeWebSocket.instances).toHaveLength(1);
  });

  it('ticket 返回 401 时停止重连并置为 unauthorized', async () => {
    const states: string[] = [];
    const socket = new ImSocket({
      getTicket: () => Promise.reject(Object.assign(new Error('unauthorized'), { code: 401 })),
      onFrame: () => undefined,
      onStateChange: (state) => states.push(state),
    });
    socket.connect();
    await vi.advanceTimersByTimeAsync(0);

    expect(states).toEqual(['connecting', 'unauthorized']);
    expect(FakeWebSocket.instances).toHaveLength(0);

    /* 401 是终态：60s 内一次都不许再拨号，否则就是无限退避打 401 */
    await vi.advanceTimersByTimeAsync(60_000);
    expect(FakeWebSocket.instances).toHaveLength(0);
    expect(states).toEqual(['connecting', 'unauthorized']);
  });

  it('ticket 非 401 失败仍按退避重连', async () => {
    let calls = 0;
    const socket = new ImSocket({
      getTicket: () => {
        calls += 1;
        return calls === 1
          ? Promise.reject(Object.assign(new Error('boom'), { code: 500 }))
          : Promise.resolve('ticket-2');
      },
      onFrame: () => undefined,
    });
    socket.connect();
    await vi.advanceTimersByTimeAsync(0);
    expect(FakeWebSocket.instances).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(1_000);
    expect(FakeWebSocket.instances).toHaveLength(1);
    expect(FakeWebSocket.instances[0].url).toContain('ticket=ticket-2');
  });

  it('登录态恢复后可 retry 重新建连', async () => {
    let authorized = false;
    const socket = new ImSocket({
      getTicket: () =>
        authorized
          ? Promise.resolve('ticket-2')
          : Promise.reject(Object.assign(new Error('unauthorized'), { code: 401 })),
      onFrame: () => undefined,
    });
    socket.connect();
    await vi.advanceTimersByTimeAsync(0);
    expect(FakeWebSocket.instances).toHaveLength(0);

    authorized = true;
    socket.retry();
    await vi.advanceTimersByTimeAsync(0);

    expect(FakeWebSocket.instances).toHaveLength(1);
    expect(FakeWebSocket.instances[0].url).toContain('ticket=ticket-2');
  });

  it('主动 close 之后 retry 不建连（卸载后迟到的重试不能复活连接）', async () => {
    const socket = new ImSocket({
      getTicket: () => Promise.reject(Object.assign(new Error('unauthorized'), { code: 401 })),
      onFrame: () => undefined,
    });
    socket.connect();
    await vi.advanceTimersByTimeAsync(0);

    socket.close();
    socket.retry();
    await vi.advanceTimersByTimeAsync(0);

    expect(FakeWebSocket.instances).toHaveLength(0);
  });
});

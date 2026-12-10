// IM WebSocket 客户端：一次性 ticket 握手、心跳、指数退避重连、帧分发
//
// 安全口径：JWT 严禁进入 WS URL；每次建连前调用 POST /im/v1/ws-ticket 换取 60s 一次性 ticket。

import { createLogger } from '@bluewhale/whale-common-tools';
import { tt } from '../i18n/t';

const logger = createLogger('whale-service-im › ws');

const BASE_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 30000;
const DEFAULT_HEARTBEAT_SECONDS = 30;
/**
 * 连续多少个心跳间隔没收到任何帧就判定连接已死。
 *
 * <p>半开连接（网络切换、代理静默断链）时浏览器不会派发 `onclose`，
 * 只发 ping 而不看回帧会一直"假装在线"——用户发消息也在发、但收不到任何新消息。
 * 服务端每个 ping 都会回 `pong`，所以正常连接每半格心跳就会有帧。</p>
 */
const HEARTBEAT_MISS_LIMIT = 3;

/** 服务端帧（type 为帧类型，其余字段随类型变化） */
export interface ImFrame {
  type: string;
  [key: string]: unknown;
}

export type SocketState = 'connecting' | 'open' | 'closed' | 'unauthorized';

/**
 * 是否为「凭证失效」类错误（登录态过期/被踢）。
 *
 * <p>用鸭子类型判 `code`，传输层不依赖具体 HTTP 客户端实现。</p>
 */
function isCredentialError(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 401
  );
}

export interface ImSocketOptions {
  /** 换取一次性 ticket */
  getTicket: () => Promise<string>;
  /** 帧回调 */
  onFrame: (frame: ImFrame) => void;
  /** 连接状态变化 */
  onStateChange?: (state: SocketState) => void;
  /** 重连成功（收到 ready 帧）后回调，用于按 lastSeq 补拉 */
  onReconnect?: () => void;
}

export class ImSocket {
  private readonly options: ImSocketOptions;

  private ws: WebSocket | null = null;

  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  private attempts = 0;

  private closedByUser = false;

  private connectedOnce = false;

  /**
   * 凭证已失效：ticket 接口返回 401 时停止自动重连。
   *
   * <p>退避重连在这种场景下是纯空转——每秒打一次必然 401 的接口，用户还看不到
   * 「请重新登录」，只在控制台刷日志。恢复登录态后由 `retry()` 重新开始。</p>
   */
  private authFailed = false;

  /** 最近一次收到服务端帧的时间（半开连接检测） */
  private lastFrameAt = 0;

  constructor(options: ImSocketOptions) {
    this.options = options;
  }

  /** 建立连接（幂等：已连接时忽略） */
  connect(): void {
    if (this.ws) {
      return;
    }
    this.closedByUser = false;
    this.authFailed = false;
    void this.open();
  }

  /**
   * 凭证恢复后手动重试（用户重新登录、页面重新可见）。
   *
   * <p>仅在「因 401 停连」时有意义：其他状态下自动重连仍在跑，重复拨号没有好处。</p>
   */
  retry(): void {
    if (this.ws || !this.authFailed) {
      return;
    }
    this.authFailed = false;
    this.closedByUser = false;
    this.attempts = 0;
    this.clearReconnect();
    void this.open();
  }

  /** 主动关闭：不再自动重连 */
  close(): void {
    this.closedByUser = true;
    /* 关掉后 retry() 必须变成空操作：否则「401 停连 → 卸载」之后一次迟到的
       retry 会把 closedByUser 清掉，重新拨号建连 */
    this.authFailed = false;
    this.clearHeartbeat();
    this.clearReconnect();
    const socket = this.ws;
    this.ws = null;
    socket?.close();
    this.options.onStateChange?.('closed');
  }

  /** 换取 ticket 并建连；ticket 401 直接停连，其他失败走退避重连 */
  private async open(): Promise<void> {
    if (this.closedByUser || this.authFailed) {
      return;
    }
    this.options.onStateChange?.('connecting');
    let ticket: string;
    try {
      ticket = await this.options.getTicket();
    } catch (error) {
      if (isCredentialError(error)) {
        this.authFailed = true;
        this.clearReconnect();
        logger.warn(tt('rt.ws.ticketExpired'));
        this.options.onStateChange?.('unauthorized');
        return;
      }
      logger.warn(tt('rt.ws.ticket'), error);
      this.scheduleReconnect();
      return;
    }
    if (this.closedByUser) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/im/ws?ticket=${encodeURIComponent(ticket)}`;
    let socket: WebSocket;
    try {
      socket = new WebSocket(url);
    } catch (error) {
      logger.warn(tt('rt.ws.open'), error);
      this.scheduleReconnect();
      return;
    }
    this.ws = socket;

    /* 所有回调都先确认自己还是「当前连接」：主动 close 后旧 socket 的 onclose 是异步派发的，
       若此时已经建了新连接，旧回调会把 this.ws 置空并再排一次重连（双连接/漏连接） */
    socket.onmessage = (event) => {
      if (this.ws !== socket) {
        return;
      }
      this.handleMessage(event.data);
    };
    socket.onopen = () => {
      if (this.ws !== socket) {
        return;
      }
      this.attempts = 0;
      this.options.onStateChange?.('open');
    };
    socket.onerror = () => {
      if (this.ws !== socket) {
        return;
      }
      logger.warn(tt('rt.ws.transfer'));
    };
    socket.onclose = () => {
      if (this.ws !== socket) {
        return;
      }
      this.ws = null;
      this.clearHeartbeat();
      this.options.onStateChange?.('closed');
      if (!this.closedByUser) {
        this.scheduleReconnect();
      }
    };
  }

  /** 解析并分发帧；ready 帧启动心跳并触发重连补拉 */
  private handleMessage(raw: unknown): void {
    if (typeof raw !== 'string') {
      return;
    }
    let frame: ImFrame;
    try {
      frame = JSON.parse(raw) as ImFrame;
    } catch {
      logger.warn(tt('rt.ws.parse'));
      return;
    }
    this.lastFrameAt = Date.now();
    if (frame.type === 'ready') {
      const heartbeatSeconds =
        typeof frame.heartbeatSeconds === 'number' && frame.heartbeatSeconds > 0
          ? frame.heartbeatSeconds
          : DEFAULT_HEARTBEAT_SECONDS;
      this.startHeartbeat(Math.max(5, Math.floor(heartbeatSeconds / 2)));
      if (this.connectedOnce) {
        this.options.onReconnect?.();
      }
      this.connectedOnce = true;
    }
    this.options.onFrame(frame);
  }

  /** 按服务端建议间隔发送 ping，并在连续多个间隔没有回帧时判定连接已死 */
  private startHeartbeat(intervalSeconds: number): void {
    this.clearHeartbeat();
    this.lastFrameAt = Date.now();
    const intervalMs = intervalSeconds * 1000;
    this.heartbeatTimer = setInterval(() => {
      const socket = this.ws;
      if (!socket || socket.readyState !== WebSocket.OPEN) {
        return;
      }
      if (Date.now() - this.lastFrameAt > intervalMs * HEARTBEAT_MISS_LIMIT) {
        /* 半开连接：浏览器不派发 onclose，主动 close 才会走 onclose → scheduleReconnect */
        logger.warn(tt('rt.ws.stalled'));
        socket.close();
        return;
      }
      socket.send(JSON.stringify({ type: 'ping' }));
    }, intervalMs);
  }

  /** 退避重连：1s、2s、4s…最大 30s */
  private scheduleReconnect(): void {
    if (this.closedByUser || this.reconnectTimer) {
      return;
    }
    const delay = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** this.attempts);
    this.attempts += 1;
    logger.warn(tt('rt.ws.reconnect', { delay, attempt: this.attempts }));
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.open();
    }, delay);
  }

  private clearHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private clearReconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}

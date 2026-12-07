// WS 生命周期：挂载即建连，卸载即关闭；帧交给 useImData 处理

import { useEffect, useRef, useState } from 'react';
import { createLogger } from '@bluewhale/whale-common-tools';
import { imApi } from '../api/im';
import { tt } from '../i18n/t';
import { ImSocket, type ImFrame, type SocketState } from '../ws/client';

const logger = createLogger('whale-im › socket');

export function useImSocket(
  handleFrame: (frame: ImFrame) => void,
  refreshAfterReconnect: () => Promise<void>,
): SocketState {
  const [state, setState] = useState<SocketState>('connecting');
  const socketRef = useRef<ImSocket | null>(null);

  useEffect(() => {
    const socket = new ImSocket({
      getTicket: async () => (await imApi.wsTicket()).ticket,
      onFrame: handleFrame,
      onStateChange: setState,
      onReconnect: () => {
        /* 补拉本身已内部兜底，这里再兜一层：漏掉的 rejection 会变成 unhandled，
           在微前端里只表现为控制台一条谁也不看的红字 */
        void refreshAfterReconnect().catch((error) => {
          logger.warn(tt('rt.reconnect.log'), error);
        });
      },
    });
    socketRef.current = socket;
    socket.connect();
    return () => {
      socket.close();
      socketRef.current = null;
    };
  }, [handleFrame, refreshAfterReconnect]);

  return state;
}

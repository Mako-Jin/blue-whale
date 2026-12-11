import { Tag } from 'antd';
import { messages } from '../messages';

/** 启停状态标签：兼容后端 int（1/0）与字符串枚举，未知值原样展示。 */
export default function StatusTag({ status }: { status: string | number }) {
  if (status === 'ENABLED' || status === 1) {
    return <Tag color="green">{messages.statusEnabled}</Tag>;
  }
  if (status === 'DISABLED' || status === 0) {
    return <Tag>{messages.statusDisabled}</Tag>;
  }
  return <Tag>{status}</Tag>;
}

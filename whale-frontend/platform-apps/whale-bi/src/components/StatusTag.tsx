import { Tag } from 'antd';
import { useI18n } from '../i18n';

/** 启停状态标签：兼容后端 int（1/0）与字符串枚举，未知值原样展示。 */
export default function StatusTag({ status }: { status: string | number }) {
  const { t } = useI18n();
  if (status === 'ENABLED' || status === 1) {
    return <Tag color="green">{t('common.statusEnabled')}</Tag>;
  }
  if (status === 'DISABLED' || status === 0) {
    return <Tag>{t('common.statusDisabled')}</Tag>;
  }
  return <Tag>{status}</Tag>;
}

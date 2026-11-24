// NotificationPreferences —— 用户通知偏好设置（Wave 6.17d）
//
// 数据存 auth 通用用户配置（/auth/v1/user-config），语义解释在 whale-message：
// 渠道开关集 + 静默时段（HH:mm，可跨零点）+ 最低级别阈值；站内信不受静默与阈值限制。
// 保存失败只提示，不影响页面其余部分；删除即恢复「按平台默认放行」。

import {
  Alert,
  App,
  Button,
  Card,
  Checkbox,
  Col,
  Input,
  Popconfirm,
  Row,
  Select,
  Space,
  Spin,
} from 'antd';
import { useCallback, useEffect, useState } from 'react';
import {
  deleteNotifyPreference,
  listNotifyPreferences,
  saveNotifyPreference,
  type NotifyPreference,
} from '../api/preferences';
import { useI18n } from '../i18n';
import { tt } from '../i18n/t';
import type { MessageKey } from '../i18n/messages';

/**
 * 可选渠道（站内信不受静默与阈值限制，语义见 whale-message resolve）。
 *
 * 这里只放「值」，label 在组件里按当前语言取：模块级常量会把文案冻在首次渲染的
 * 语言上，切语言后 antd 拿到的是同一份对象引用，界面不变。
 */
const CHANNEL_VALUES = ['INAPP', 'EMAIL', 'SMS', 'IM'] as const;

/** 阈值选项（低于该级别的非站内信渠道被过滤；空=不设阈值） */
const MIN_LEVEL_VALUES = ['', 'INFO', 'WARN', 'ERROR', 'CRITICAL'] as const;

/** 已开放自助配置的业务域（与 message resolve 的 bizType 对齐）及其词条 */
const BIZ_SECTIONS: { bizType: string; titleKey: MessageKey; descKey: MessageKey }[] = [
  {
    bizType: 'twin.alert',
    titleKey: 'prefs.section.twinAlert',
    descKey: 'prefs.section.twinAlert.desc',
  },
];

/** HH:mm 口径校验（合法则原样返回，否则 null） */
function normalizeHHmm(value: string): string | null {
  if (!value) {
    return '';
  }
  const text = value.trim();
  if (!/^\d{2}:\d{2}$/.test(text)) {
    return null;
  }
  const [h, m] = text.split(':').map(Number);
  if (h > 23 || m > 59) {
    return null;
  }
  return text;
}

/** 单个业务域的偏好编辑卡 */
function PreferenceSection({
  bizType,
  title,
  description,
  initial,
  onSaved,
}: {
  bizType: string;
  title: string;
  description: string;
  initial: NotifyPreference | null;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const { message } = App.useApp();
  const [channels, setChannels] = useState<string[]>(initial?.channels ?? ['INAPP']);
  const [minLevel, setMinLevel] = useState<string>(initial?.minLevel ?? '');
  const [quietStart, setQuietStart] = useState<string>(initial?.quietStart ?? '');
  const [quietEnd, setQuietEnd] = useState<string>(initial?.quietEnd ?? '');
  const [saving, setSaving] = useState(false);

  const channelLabel: Record<string, string> = {
    INAPP: t('prefs.channel.inapp'),
    EMAIL: t('prefs.channel.email'),
    SMS: t('prefs.channel.sms'),
    IM: t('prefs.channel.im'),
  };
  const levelLabel: Record<string, string> = {
    '': t('prefs.level.none'),
    INFO: t('prefs.level.info'),
    WARN: t('prefs.level.warn'),
    ERROR: t('prefs.level.error'),
    CRITICAL: t('prefs.level.critical'),
  };

  const toggleChannel = (value: string, checked: boolean) => {
    setChannels((prev) =>
      checked ? [...new Set([...prev, value])] : prev.filter((item) => item !== value),
    );
  };

  const handleSave = async () => {
    const start = normalizeHHmm(quietStart);
    const end = normalizeHHmm(quietEnd);
    if (start === null || end === null) {
      message.error(tt('prefs.msg.quietInvalid'));
      return;
    }
    if (!channels.length) {
      message.error(tt('prefs.msg.channelRequired'));
      return;
    }
    setSaving(true);
    try {
      const value: NotifyPreference = { channels };
      if (minLevel) {
        value.minLevel = minLevel;
      }
      if (start && end) {
        value.quietStart = start;
        value.quietEnd = end;
      }
      await saveNotifyPreference(`notify.${bizType}`, value);
      message.success(tt('prefs.msg.saved'));
      onSaved();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('prefs.msg.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    try {
      await deleteNotifyPreference(`notify.${bizType}`);
      setChannels(['INAPP']);
      setMinLevel('');
      setQuietStart('');
      setQuietEnd('');
      message.success(tt('prefs.msg.resetDone'));
      onSaved();
    } catch (error) {
      message.error(error instanceof Error ? error.message : tt('prefs.msg.resetFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card
      title={title}
      extra={
        <Popconfirm title={t('prefs.reset.confirm')} onConfirm={() => void handleReset()}>
          <Button size="small">{t('prefs.reset')}</Button>
        </Popconfirm>
      }
    >
      <p style={{ color: 'var(--ant-color-text-secondary, #8f959e)', marginTop: 0 }}>
        {description}
      </p>
      <Row gutter={[16, 12]}>
        <Col span={24}>
          <Space wrap>
            {CHANNEL_VALUES.map((value) => (
              <Checkbox
                key={value}
                checked={channels.includes(value)}
                onChange={(event) => toggleChannel(value, event.target.checked)}
              >
                {channelLabel[value] ?? value}
              </Checkbox>
            ))}
          </Space>
        </Col>
        <Col span={12}>
          <Space>
            <span>{t('prefs.level.label')}</span>
            <Select
              style={{ width: 180 }}
              value={minLevel}
              options={MIN_LEVEL_VALUES.map((value) => ({ value, label: levelLabel[value] }))}
              onChange={setMinLevel}
            />
          </Space>
        </Col>
        <Col span={12}>
          <Space>
            <span>{t('prefs.quiet.label')}</span>
            <Input
              style={{ width: 90 }}
              placeholder="22:00"
              value={quietStart}
              onChange={(event) => setQuietStart(event.target.value)}
            />
            <span>{t('prefs.quiet.to')}</span>
            <Input
              style={{ width: 90 }}
              placeholder="08:00"
              value={quietEnd}
              onChange={(event) => setQuietEnd(event.target.value)}
            />
            <span style={{ color: '#8f959e' }}>{t('prefs.quiet.hint')}</span>
          </Space>
        </Col>
        <Col span={24}>
          <Button type="primary" loading={saving} onClick={() => void handleSave()}>
            {t('prefs.save')}
          </Button>
        </Col>
      </Row>
    </Card>
  );
}

/** 通知偏好设置页 */
export default function NotificationPreferences() {
  const { t } = useI18n();
  const [initials, setInitials] = useState<Record<string, NotifyPreference> | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const items = await listNotifyPreferences();
      const map: Record<string, NotifyPreference> = {};
      items.forEach((item) => {
        try {
          map[item.configKey] = JSON.parse(item.configValue) as NotifyPreference;
        } catch {
          // 单条解析失败忽略：该域按默认渲染
        }
      });
      setInitials(map);
    } catch (error) {
      setInitials({});
      setLoadError(error instanceof Error ? error.message : tt('prefs.msg.loadFailed'));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, reloadToken]);

  if (!initials) {
    return (
      <div style={{ padding: 32 }}>
        <Spin />
      </div>
    );
  }

  return (
    <div style={{ padding: 24 }}>
      <h2 style={{ marginTop: 0 }}>{t('prefs.title')}</h2>
      {loadError && (
        <Alert type="warning" showIcon message={loadError} style={{ marginBottom: 16 }} />
      )}
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        {BIZ_SECTIONS.map((section) => (
          <PreferenceSection
            key={section.bizType}
            bizType={section.bizType}
            title={t(section.titleKey)}
            description={t(section.descKey)}
            initial={initials[`notify.${section.bizType}`] ?? null}
            onSaved={() => setReloadToken((token) => token + 1)}
          />
        ))}
      </Space>
    </div>
  );
}

// SLA 设置：三档优先级响应 / 解决时限与 7×8 工作日历
import { useEffect, useState } from 'react';
import {
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Typography,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import {
  getServiceCalendar,
  listSlaPolicies,
  saveServiceCalendar,
  saveSlaPolicies,
  type ServiceCalendarView,
  type SlaPolicyView,
} from '../../api/service';
import {
  TICKET_PRIORITY_LABEL_KEYS,
  enumOptions,
  labelOf,
} from '../../utils/dict';
import { useI18n } from '../../i18n';
import { tt } from '../../i18n/t';
import type { MessageKey } from '../../i18n/messages';

/** 工作日历表单值 */
interface CalendarFormValues {
  calendarCode?: string;
  workdayStart: string;
  workdayEnd: string;
  breakMinutes: number;
  weekdays: string[];
  enabled: boolean;
}

/** 星期文案（ISO 1–7） */
const WEEKDAY_LABEL_KEYS: Record<string, MessageKey> = {
  '1': 'sla.weekday.1',
  '2': 'sla.weekday.2',
  '3': 'sla.weekday.3',
  '4': 'sla.weekday.4',
  '5': 'sla.weekday.5',
  '6': 'sla.weekday.6',
  '7': 'sla.weekday.7',
};

/**
 * 读取错误文案。
 *
 * @param error 异常对象
 * @returns 可展示的错误信息
 */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : tt('common.failed');
}

/**
 * 拆分星期字符串为数组。
 *
 * @param weekdays 逗号分隔的 ISO 星期
 * @returns 星期数组
 */
function splitWeekdays(weekdays?: string | null): string[] {
  return (weekdays ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '');
}

/** SLA 设置页 */
export default function ServiceSlaPage() {
  const { t } = useI18n();
  const [policyForm] = Form.useForm<{ policies: SlaPolicyView[] }>();
  const [calendarForm] = Form.useForm<CalendarFormValues>();
  const [policies, setPolicies] = useState<SlaPolicyView[]>([]);
  const [calendar, setCalendar] = useState<ServiceCalendarView | null>(null);
  const [loading, setLoading] = useState(false);
  const [savingPolicies, setSavingPolicies] = useState(false);
  const [savingCalendar, setSavingCalendar] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([listSlaPolicies(), getServiceCalendar()])
      .then(([policyRows, calendarView]) => {
        if (!active) {
          return;
        }
        setPolicies(policyRows);
        setCalendar(calendarView);
        policyForm.setFieldsValue({ policies: policyRows });
        calendarForm.setFieldsValue({
          calendarCode: calendarView.calendarCode,
          workdayStart: calendarView.workdayStart,
          workdayEnd: calendarView.workdayEnd,
          breakMinutes: calendarView.breakMinutes,
          weekdays: splitWeekdays(calendarView.weekdays),
          enabled: calendarView.enabled,
        });
      })
      .catch((error: unknown) => {
        message.error(errorText(error));
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [policyForm, calendarForm]);

  const handleSavePolicies = async () => {
    setSavingPolicies(true);
    try {
      const values = await policyForm.validateFields();
      const saved = await saveSlaPolicies({ policies: values.policies });
      setPolicies(saved);
      policyForm.setFieldsValue({ policies: saved });
      message.success(t('sla.savedPolicy'));
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    } finally {
      setSavingPolicies(false);
    }
  };

  const handleSaveCalendar = async () => {
    setSavingCalendar(true);
    try {
      const values = await calendarForm.validateFields();
      const saved = await saveServiceCalendar({
        calendarCode: values.calendarCode,
        workdayStart: values.workdayStart,
        workdayEnd: values.workdayEnd,
        breakMinutes: values.breakMinutes,
        weekdays: values.weekdays.join(','),
        enabled: values.enabled,
      });
      setCalendar(saved);
      calendarForm.setFieldsValue({
        calendarCode: saved.calendarCode,
        workdayStart: saved.workdayStart,
        workdayEnd: saved.workdayEnd,
        breakMinutes: saved.breakMinutes,
        weekdays: splitWeekdays(saved.weekdays),
        enabled: saved.enabled,
      });
      message.success(t('sla.savedCalendar'));
    } catch (error) {
      if (error instanceof Error) {
        message.error(errorText(error));
      }
    } finally {
      setSavingCalendar(false);
    }
  };

  const columns: TableProps<SlaPolicyView>['columns'] = [
    {
      title: t('common.priority'),
      dataIndex: 'priority',
      width: 140,
      render: (value?: string | null) => labelOf(TICKET_PRIORITY_LABEL_KEYS, value, t),
    },
    { title: t('sla.responseHours'), dataIndex: 'responseHours', width: 180 },
    { title: t('sla.resolveHours'), dataIndex: 'resolveHours', width: 180 },
    {
      title: t('common.enabled'),
      dataIndex: 'enabled',
      width: 100,
      render: (value?: boolean | null) => (value ? t('common.enabled') : t('common.disabled')),
    },
  ];

  return (
    <Card title={t('sla.title')} loading={loading}>
      <Typography.Text strong style={{ display: 'block', marginBottom: 12 }}>
        {t('sla.policyTitle')}
      </Typography.Text>
      <Form form={policyForm} layout="vertical">
        <Form.List name="policies">
          {(fields) => (
            <Row gutter={12}>
              {fields.map((field) => {
                const priority =
                  policies[field.name]?.priority ??
                  Object.keys(TICKET_PRIORITY_LABEL_KEYS)[field.name];
                return (
                  <Col span={8} key={field.key}>
                    <Card
                      size="small"
                      title={labelOf(TICKET_PRIORITY_LABEL_KEYS, priority, t)}
                    >
                      <Form.Item name={[field.name, 'priority']} hidden>
                        <Input />
                      </Form.Item>
                      <Form.Item
                        name={[field.name, 'responseHours']}
                        label={t('sla.responseHours')}
                        rules={[{ required: true, message: t('sla.requiredResponse') }]}
                      >
                        <InputNumber min={1} max={240} precision={0} style={{ width: '100%' }} />
                      </Form.Item>
                      <Form.Item
                        name={[field.name, 'resolveHours']}
                        label={t('sla.resolveHours')}
                        rules={[{ required: true, message: t('sla.requiredResolve') }]}
                      >
                        <InputNumber min={1} max={720} precision={0} style={{ width: '100%' }} />
                      </Form.Item>
                      <Form.Item
                        name={[field.name, 'enabled']}
                        label={t('common.enabled')}
                        valuePropName="checked"
                      >
                        <Switch />
                      </Form.Item>
                    </Card>
                  </Col>
                );
              })}
            </Row>
          )}
        </Form.List>
        <Space style={{ marginTop: 12 }}>
          <Button type="primary" loading={savingPolicies} onClick={() => void handleSavePolicies()}>
            {t('sla.savePolicy')}
          </Button>
        </Space>
      </Form>
      <Table<SlaPolicyView>
        style={{ marginTop: 16 }}
        rowKey="priority"
        size="small"
        pagination={false}
        columns={columns}
        dataSource={policies}
      />

      <Typography.Text strong style={{ display: 'block', margin: '24px 0 12px' }}>
        {t('sla.calendarTitle')}
      </Typography.Text>
      <Form form={calendarForm} layout="vertical">
        <Row gutter={12}>
          <Col span={6}>
            <Form.Item name="calendarCode" label={t('sla.calendarCode')}>
              <Input maxLength={32} />
            </Form.Item>
          </Col>
          <Col span={6}>
            <Form.Item
              name="workdayStart"
              label={t('sla.workdayStart')}
              rules={[
                { required: true, message: t('sla.requiredWorkdayStart') },
                { pattern: /^[0-9]{1,2}:[0-9]{2}$/, message: t('sla.timeFormat') },
              ]}
            >
              <Input placeholder="09:00" maxLength={5} />
            </Form.Item>
          </Col>
          <Col span={6}>
            <Form.Item
              name="workdayEnd"
              label={t('sla.workdayEnd')}
              rules={[
                { required: true, message: t('sla.requiredWorkdayEnd') },
                { pattern: /^[0-9]{1,2}:[0-9]{2}$/, message: t('sla.timeFormat') },
              ]}
            >
              <Input placeholder="18:00" maxLength={5} />
            </Form.Item>
          </Col>
          <Col span={6}>
            <Form.Item
              name="breakMinutes"
              label={t('sla.breakMinutes')}
              rules={[{ required: true, message: t('sla.requiredBreak') }]}
            >
              <InputNumber min={0} max={480} precision={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={12}>
          <Col span={12}>
            <Form.Item
              name="weekdays"
              label={t('sla.workdays')}
              rules={[{ required: true, message: t('sla.selectWorkdays') }]}
            >
              <Select
                mode="multiple"
                options={enumOptions(WEEKDAY_LABEL_KEYS, t)}
                placeholder={t('sla.selectWorkdays')}
              />
            </Form.Item>
          </Col>
          <Col span={6}>
            <Form.Item name="enabled" label={t('common.enabled')} valuePropName="checked">
              <Switch />
            </Form.Item>
          </Col>
          <Col span={6}>
            <Form.Item label=" " colon={false}>
              <Button
                type="primary"
                loading={savingCalendar}
                onClick={() => void handleSaveCalendar()}
              >
                {t('sla.saveCalendar')}
              </Button>
            </Form.Item>
          </Col>
        </Row>
      </Form>
      {calendar && (
        <Typography.Text type="secondary" style={{ display: 'block', marginTop: 8 }}>
          {t('sla.current', {
            code: calendar.calendarCode,
            start: calendar.workdayStart,
            end: calendar.workdayEnd,
            breakMinutes: calendar.breakMinutes,
            weekdays: calendar.weekdays,
            enabled: calendar.enabled ? t('common.enabled') : t('common.disabled'),
          })}
        </Typography.Text>
      )}
      <Typography.Text type="secondary" style={{ display: 'block', marginTop: 8 }}>
        {t('sla.footnote')}
      </Typography.Text>
    </Card>
  );
}

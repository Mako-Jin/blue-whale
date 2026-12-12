// 南郊农庄作物目录：新增 / 编辑 / 上下架 / 逻辑删除
// 作物由管理员维护，玩家端（whale-world）动态读取，不需要发版。
// 权限码：sys:farm:crop:view（查看）/ sys:farm:crop:manage（维护）

import {
  App,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Upload,
  type TableProps,
} from 'antd';
import { useEffect, useState } from 'react';
import { FormModal, usePermission } from '@bluewhale/whale-ui';
import { useI18n } from '../../i18n';
import { uploadFile } from '../../api/file';
import { getToken } from '../../api/token';
import {
  changeFarmCropEnabled,
  createFarmCrop,
  deleteFarmCrop,
  listFarmCrops,
  updateFarmCrop,
  type FarmCropInput,
  type FarmCropVO,
} from '../../api/farm';

/** 季节枚举值（文案在组件内按当前语言取，避免模块级写死中文） */
const SEASON_VALUES = [0, 1, 2, 3] as const;

const SEASON_KEYS = {
  0: 'farm.crop.season.spring',
  1: 'farm.crop.season.summer',
  2: 'farm.crop.season.autumn',
  3: 'farm.crop.season.winter',
} as const;

const SEASON_COLORS: Record<number, string> = {
  0: 'green',
  1: 'red',
  2: 'gold',
  3: 'blue',
};

/**
 * 作物图标预览。
 *
 * <p>文件服务的预览接口需要 Authorization，`<img src>` 带不了头，所以站内
 * `/file/v1/...` 地址先带 token 取 blob 再渲染；外部 http 地址直接显示。</p>
 */
function CropIcon({ url, size = 36 }: { url?: string | null; size?: number }) {
  const { t } = useI18n();
  const [src, setSrc] = useState<string>();

  useEffect(() => {
    if (!url) {
      setSrc(undefined);
      return undefined;
    }
    if (!url.startsWith('/file/v1/')) {
      setSrc(url);
      return undefined;
    }
    let objectUrl: string | null = null;
    let cancelled = false;
    const token = getToken();
    void fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return response.blob();
      })
      .then((blob) => {
        if (cancelled) {
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => {
        if (!cancelled) {
          setSrc(undefined);
        }
      });
    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [url]);

  if (!src) {
    return <span style={{ color: '#bbb', fontSize: 12 }}>{t('farm.crop.empty')}</span>;
  }
  return (
    <img
      src={src}
      alt={t('farm.crop.iconAlt')}
      style={{
        width: size,
        height: size,
        objectFit: 'contain',
        borderRadius: 4,
        background: '#fafafa',
      }}
    />
  );
}

export default function CropList() {
  const { message } = App.useApp();
  const { has } = usePermission();
  const { t } = useI18n();
  const canManage = has('sys:farm:crop:manage');

  const seasonLabel = (season: number): string => {
    const key = SEASON_KEYS[season as keyof typeof SEASON_KEYS];
    return key ? t(key) : '-';
  };
  const seasonOptions = SEASON_VALUES.map((value) => ({
    value,
    label: t(SEASON_KEYS[value]),
  }));

  const [rows, setRows] = useState<FarmCropVO[]>([]);
  const [loading, setLoading] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<FarmCropVO | null>(null);
  const [initial, setInitial] = useState<Partial<FarmCropInput>>();
  const [form] = Form.useForm<FarmCropInput>();
  const iconUrl = Form.useWatch('iconUrl', form);
  const canUpload = has('sys:file:upload');

  /**
   * 上传作物图标：限制图片类型与 512KB，成功后把文件预览地址写回 iconUrl。
   *
   * @param file 用户选择的文件
   */
  const uploadIcon = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      message.error(t('farm.crop.msg.uploadImageOnly'));
      return;
    }
    if (file.size > 512 * 1024) {
      message.error(t('farm.crop.msg.iconTooLarge'));
      return;
    }
    try {
      const uploaded = await uploadFile(file);
      form.setFieldValue('iconUrl', `/file/v1/${uploaded.id}/preview`);
      message.success(t('farm.crop.msg.iconUploaded'));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('farm.crop.msg.iconUploadFailed'));
    }
  };

  const showError = (error: unknown, fallback: string) => {
    message.error(error instanceof Error ? error.message : fallback);
  };

  const load = () => {
    setLoading(true);
    listFarmCrops()
      .then((list) => setRows(list ?? []))
      .catch((error: unknown) => showError(error, t('farm.crop.msg.loadFailed')))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load only on first mount
  }, []);

  const openCreate = () => {
    setEditing(null);
    setInitial({
      season: 0,
      growSeconds: 180,
      waterBoost: 0.4,
      yieldAmount: 2,
      leafColor: '#6f9a45',
      ripeColor: '#a8c95a',
      plantHeight: 0.55,
      stemWidth: 0.07,
      leafCount: 3,
      leafWidth: 0.16,
      leafLength: 0.38,
      fruitSize: 0,
      enabled: true,
      sortNo: rows.length + 1,
    });
    setFormOpen(true);
  };

  const openEdit = (record: FarmCropVO) => {
    setEditing(record);
    setInitial({
      cropCode: record.cropCode,
      nameZh: record.nameZh,
      nameEn: record.nameEn,
      season: record.season,
      growSeconds: record.growSeconds,
      waterBoost: record.waterBoost,
      yieldAmount: record.yieldAmount,
      leafColor: record.leafColor,
      ripeColor: record.ripeColor,
      plantHeight: record.plantHeight,
      stemWidth: record.stemWidth,
      leafCount: record.leafCount,
      leafWidth: record.leafWidth,
      leafLength: record.leafLength,
      fruitSize: record.fruitSize,
      iconUrl: record.iconUrl ?? undefined,
      enabled: record.enabled,
      sortNo: record.sortNo,
      description: record.description ?? undefined,
    });
    setFormOpen(true);
  };

  const handleSubmit = async (values: FarmCropInput) => {
    const payload: FarmCropInput = {
      ...values,
      iconUrl: values.iconUrl?.trim() || undefined,
      description: values.description?.trim() || undefined,
    };
    try {
      if (editing) {
        await updateFarmCrop(editing.id, payload);
        message.success(t('farm.crop.msg.updated'));
      } else {
        await createFarmCrop(payload);
        message.success(t('farm.crop.msg.created'));
      }
      setFormOpen(false);
      load();
    } catch (error) {
      showError(error, t('farm.crop.msg.saveFailed'));
      throw error;
    }
  };

  const toggleEnabled = async (record: FarmCropVO, enabled: boolean) => {
    try {
      await changeFarmCropEnabled(record.id, enabled);
      message.success(t(enabled ? 'farm.crop.msg.enabled' : 'farm.crop.msg.disabled'));
      load();
    } catch (error) {
      showError(error, t('farm.crop.msg.toggleFailed'));
    }
  };

  const remove = async (record: FarmCropVO) => {
    try {
      await deleteFarmCrop(record.id);
      message.success(t('farm.crop.msg.deleted'));
      load();
    } catch (error) {
      showError(error, t('farm.crop.msg.deleteFailed'));
    }
  };

  const columns: TableProps<FarmCropVO>['columns'] = [
    {
      title: t('farm.crop.col.icon'),
      key: 'icon',
      width: 64,
      render: (_, row) => <CropIcon url={row.iconUrl} />,
    },
    {
      title: t('farm.crop.col.code'),
      dataIndex: 'cropCode',
      width: 140,
      render: (value: string) => <Tag>{value}</Tag>,
    },
    {
      title: t('farm.crop.col.name'),
      key: 'name',
      width: 180,
      render: (_, row) => (
        <Space size={6}>
          <span>{row.nameZh}</span>
          <span style={{ color: '#999' }}>{row.nameEn}</span>
        </Space>
      ),
    },
    {
      title: t('farm.crop.col.season'),
      dataIndex: 'season',
      width: 70,
      render: (value: number) => (
        <Tag color={SEASON_COLORS[value] ?? 'default'}>{seasonLabel(value)}</Tag>
      ),
    },
    {
      title: t('farm.crop.col.grow'),
      dataIndex: 'growSeconds',
      width: 95,
      render: (value: number) => t('farm.crop.seconds', { value }),
    },
    {
      title: t('farm.crop.col.water'),
      dataIndex: 'waterBoost',
      width: 80,
      render: (value: number) => `${Math.round(value * 100)}%`,
    },
    {
      title: t('farm.crop.col.yield'),
      dataIndex: 'yieldAmount',
      width: 70,
    },
    {
      title: t('farm.crop.col.colors'),
      key: 'colors',
      width: 120,
      render: (_, row) => (
        <Space size={4}>
          <span
            title={t('farm.crop.title.seedling')}
            style={{ width: 14, height: 14, background: row.leafColor, display: 'inline-block' }}
          />
          <span
            title={t('farm.crop.title.ripe')}
            style={{ width: 14, height: 14, background: row.ripeColor, display: 'inline-block' }}
          />
        </Space>
      ),
    },
    {
      title: t('farm.crop.col.form'),
      key: 'form',
      width: 150,
      render: (_, row) => (
        <span style={{ color: '#666' }}>
          {t('farm.crop.formSummary', {
            height: row.plantHeight,
            leaves:
              t('farm.crop.unit.leaf', { value: row.leafCount }) +
              (row.fruitSize > 0 ? t('farm.crop.unit.fruit', { value: row.fruitSize }) : ''),
          })}
        </span>
      ),
    },
    {
      title: t('farm.crop.col.sort'),
      dataIndex: 'sortNo',
      width: 70,
    },
    {
      title: t('farm.crop.col.status'),
      dataIndex: 'enabled',
      width: 100,
      render: (value: boolean, row) => (
        <Switch
          size="small"
          checked={value}
          disabled={!canManage}
          onChange={(checked) => void toggleEnabled(row, checked)}
        />
      ),
    },
    {
      title: t('farm.crop.col.updateTime'),
      dataIndex: 'updateTime',
      width: 170,
      render: (value?: string) => value ?? '-',
    },
    {
      title: t('farm.crop.col.action'),
      key: 'action',
      width: 130,
      render: (_, row) =>
        canManage ? (
          <Space size={4}>
            <Button type="link" size="small" onClick={() => openEdit(row)}>
              {t('farm.crop.action.edit')}
            </Button>
            <Popconfirm
              title={t('farm.crop.action.deleteConfirm', { name: row.nameZh })}
              onConfirm={() => void remove(row)}
            >
              <Button type="link" size="small" danger>
                {t('farm.crop.action.delete')}
              </Button>
            </Popconfirm>
          </Space>
        ) : (
          '-'
        ),
    },
  ];

  return (
    <>
      <Card
        size="small"
        title={t('farm.crop.page.title')}
        extra={
          <Space>
            <span style={{ color: '#999' }}>{t('farm.crop.page.hint')}</span>
            {canManage && (
              <Button type="primary" onClick={openCreate}>
                {t('farm.crop.page.create')}
              </Button>
            )}
          </Space>
        }
      >
        <Table<FarmCropVO>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={rows}
          loading={loading}
          pagination={false}
          scroll={{ x: 1100 }}
        />
      </Card>

      <FormModal<FarmCropInput>
        open={formOpen}
        title={
          editing
            ? t('farm.crop.form.titleEdit', { name: editing.nameZh })
            : t('farm.crop.form.titleCreate')
        }
        form={form}
        initialValues={initial}
        onOk={handleSubmit}
        onCancel={() => setFormOpen(false)}
        width={620}
      >
        <Form.Item
          name="cropCode"
          label={t('farm.crop.form.code')}
          rules={[
            { required: true, message: t('farm.crop.form.codeRequired') },
            {
              pattern: /^[a-z][a-z0-9_]{1,31}$/,
              message: t('farm.crop.form.codePattern'),
            },
          ]}
          extra={t('farm.crop.form.codeExtra')}
        >
          <Input placeholder="qingcai" maxLength={32} disabled={Boolean(editing)} />
        </Form.Item>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item
            name="nameZh"
            label={t('farm.crop.form.nameZh')}
            rules={[{ required: true, message: t('farm.crop.form.nameZhRequired') }]}
            style={{ flex: 1 }}
          >
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item
            name="nameEn"
            label={t('farm.crop.form.nameEn')}
            rules={[{ required: true, message: t('farm.crop.form.nameEnRequired') }]}
            style={{ flex: 1 }}
          >
            <Input maxLength={64} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item
            name="season"
            label={t('farm.crop.form.season')}
            rules={[{ required: true }]}
            style={{ flex: 1 }}
          >
            <Select options={seasonOptions} />
          </Form.Item>
          <Form.Item name="sortNo" label={t('farm.crop.form.sort')} style={{ flex: 1 }}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item
            name="growSeconds"
            label={t('farm.crop.form.growSeconds')}
            rules={[{ required: true, message: t('farm.crop.form.growSecondsRequired') }]}
            style={{ flex: 1 }}
          >
            <InputNumber min={1} max={86400} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="waterBoost"
            label={t('farm.crop.form.waterBoost')}
            rules={[{ required: true, message: t('farm.crop.form.waterBoostRequired') }]}
            style={{ flex: 1 }}
          >
            <InputNumber min={0} max={0.9} step={0.05} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="yieldAmount"
            label={t('farm.crop.form.yield')}
            rules={[{ required: true, message: t('farm.crop.form.yieldRequired') }]}
            style={{ flex: 1 }}
          >
            <InputNumber min={1} max={999} style={{ width: '100%' }} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item
            name="leafColor"
            label={t('farm.crop.form.leafColor')}
            rules={[{ required: true }, { pattern: /^#[0-9a-fA-F]{6}$/, message: '#RRGGBB' }]}
            style={{ flex: 1 }}
          >
            <Input maxLength={7} placeholder="#6f9a45" />
          </Form.Item>
          <Form.Item
            name="ripeColor"
            label={t('farm.crop.form.ripeColor')}
            rules={[{ required: true }, { pattern: /^#[0-9a-fA-F]{6}$/, message: '#RRGGBB' }]}
            style={{ flex: 1 }}
          >
            <Input maxLength={7} placeholder="#a8c95a" />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item
            name="plantHeight"
            label={t('farm.crop.form.plantHeight')}
            rules={[{ required: true }]}
            style={{ flex: 1 }}
          >
            <InputNumber min={0.2} max={2} step={0.05} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="stemWidth"
            label={t('farm.crop.form.stemWidth')}
            rules={[{ required: true }]}
            style={{ flex: 1 }}
          >
            <InputNumber min={0.02} max={0.2} step={0.01} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="leafCount"
            label={t('farm.crop.form.leafCount')}
            rules={[{ required: true }]}
            style={{ flex: 1 }}
          >
            <InputNumber min={1} max={8} style={{ width: '100%' }} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item
            name="leafWidth"
            label={t('farm.crop.form.leafWidth')}
            rules={[{ required: true }]}
            style={{ flex: 1 }}
          >
            <InputNumber min={0.05} max={0.6} step={0.01} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="leafLength"
            label={t('farm.crop.form.leafLength')}
            rules={[{ required: true }]}
            style={{ flex: 1 }}
          >
            <InputNumber min={0.1} max={1} step={0.05} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="fruitSize"
            label={t('farm.crop.form.fruitSize')}
            rules={[{ required: true }]}
            extra={t('farm.crop.form.fruitSizeExtra')}
            style={{ flex: 1 }}
          >
            <InputNumber min={0} max={1} step={0.05} style={{ width: '100%' }} />
          </Form.Item>
        </Space>
        <Form.Item label={t('farm.crop.form.icon')} extra={t('farm.crop.form.iconExtra')}>
          <Space.Compact style={{ width: '100%' }}>
            <Form.Item name="iconUrl" noStyle>
              <Input maxLength={512} placeholder="/file/v1/{id}/preview" />
            </Form.Item>
            {canUpload && (
              <Upload
                accept="image/png,image/jpeg,image/webp"
                showUploadList={false}
                beforeUpload={(file) => {
                  void uploadIcon(file);
                  return false;
                }}
              >
                <Button>{t('farm.crop.form.upload')}</Button>
              </Upload>
            )}
          </Space.Compact>
          <div style={{ marginTop: 8 }}>
            <CropIcon url={iconUrl} size={48} />
          </div>
        </Form.Item>
        <Form.Item name="description" label={t('farm.crop.form.description')}>
          <Input.TextArea rows={2} maxLength={500} showCount />
        </Form.Item>
        <Form.Item name="enabled" label={t('farm.crop.form.enabled')} valuePropName="checked">
          <Switch />
        </Form.Item>
      </FormModal>
    </>
  );
}

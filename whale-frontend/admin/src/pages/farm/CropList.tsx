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

const SEASON_OPTIONS = [
  { value: 0, label: '春' },
  { value: 1, label: '夏' },
  { value: 2, label: '秋' },
  { value: 3, label: '冬' },
];

const SEASON_COLORS: Record<number, string> = {
  0: 'green',
  1: 'red',
  2: 'gold',
  3: 'blue',
};

function seasonLabel(season: number): string {
  return SEASON_OPTIONS.find((item) => item.value === season)?.label ?? '-';
}

/**
 * 作物图标预览。
 *
 * <p>文件服务的预览接口需要 Authorization，`<img src>` 带不了头，所以站内
 * `/file/v1/...` 地址先带 token 取 blob 再渲染；外部 http 地址直接显示。</p>
 */
function CropIcon({ url, size = 36 }: { url?: string | null; size?: number }) {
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
    return <span style={{ color: '#bbb', fontSize: 12 }}>无</span>;
  }
  return (
    <img
      src={src}
      alt="作物图标"
      style={{ width: size, height: size, objectFit: 'contain', borderRadius: 4, background: '#fafafa' }}
    />
  );
}

export default function CropList() {
  const { message } = App.useApp();
  const { has } = usePermission();
  const canManage = has('sys:farm:crop:manage');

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
      message.error('请上传图片文件');
      return;
    }
    if (file.size > 512 * 1024) {
      message.error('图标不能超过 512KB');
      return;
    }
    try {
      const uploaded = await uploadFile(file);
      form.setFieldValue('iconUrl', `/file/v1/${uploaded.id}/preview`);
      message.success('图标已上传');
    } catch (error) {
      message.error(error instanceof Error ? error.message : '图标上传失败');
    }
  };

  const showError = (error: unknown, fallback: string) => {
    message.error(error instanceof Error ? error.message : fallback);
  };

  const load = () => {
    setLoading(true);
    listFarmCrops()
      .then((list) => setRows(list ?? []))
      .catch((error: unknown) => showError(error, '作物目录加载失败'))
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
        message.success('作物已更新');
      } else {
        await createFarmCrop(payload);
        message.success('作物已新增');
      }
      setFormOpen(false);
      load();
    } catch (error) {
      showError(error, '保存失败');
      throw error;
    }
  };

  const toggleEnabled = async (record: FarmCropVO, enabled: boolean) => {
    try {
      await changeFarmCropEnabled(record.id, enabled);
      message.success(enabled ? '作物已上架' : '作物已下架');
      load();
    } catch (error) {
      showError(error, '上下架失败');
    }
  };

  const remove = async (record: FarmCropVO) => {
    try {
      await deleteFarmCrop(record.id);
      message.success('作物已删除');
      load();
    } catch (error) {
      showError(error, '删除失败');
    }
  };

  const columns: TableProps<FarmCropVO>['columns'] = [
    {
      title: '图标',
      key: 'icon',
      width: 64,
      render: (_, row) => <CropIcon url={row.iconUrl} />,
    },
    {
      title: '作物编码',
      dataIndex: 'cropCode',
      width: 140,
      render: (value: string) => <Tag>{value}</Tag>,
    },
    {
      title: '名称',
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
      title: '季',
      dataIndex: 'season',
      width: 70,
      render: (value: number) => (
        <Tag color={SEASON_COLORS[value] ?? 'default'}>{seasonLabel(value)}</Tag>
      ),
    },
    {
      title: '生长',
      dataIndex: 'growSeconds',
      width: 95,
      render: (value: number) => `${value} 秒`,
    },
    {
      title: '浇水',
      dataIndex: 'waterBoost',
      width: 80,
      render: (value: number) => `${Math.round(value * 100)}%`,
    },
    {
      title: '产量',
      dataIndex: 'yieldAmount',
      width: 70,
    },
    {
      title: '配色',
      key: 'colors',
      width: 120,
      render: (_, row) => (
        <Space size={4}>
          <span title="苗期" style={{ width: 14, height: 14, background: row.leafColor, display: 'inline-block' }} />
          <span title="成熟" style={{ width: 14, height: 14, background: row.ripeColor, display: 'inline-block' }} />
        </Space>
      ),
    },
    {
      title: '植株形态',
      key: 'form',
      width: 150,
      render: (_, row) => (
        <span style={{ color: '#666' }}>
          {row.plantHeight}m · {row.leafCount}叶
          {row.fruitSize > 0 ? ` · 果${row.fruitSize}m` : ''}
        </span>
      ),
    },
    {
      title: '排序',
      dataIndex: 'sortNo',
      width: 70,
    },
    {
      title: '状态',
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
      title: '更新时间',
      dataIndex: 'updateTime',
      width: 170,
      render: (value?: string) => value ?? '-',
    },
    {
      title: '操作',
      key: 'action',
      width: 130,
      render: (_, row) =>
        canManage ? (
          <Space size={4}>
            <Button type="link" size="small" onClick={() => openEdit(row)}>
              编辑
            </Button>
            <Popconfirm title={`删除作物 ${row.nameZh}？`} onConfirm={() => void remove(row)}>
              <Button type="link" size="small" danger>
                删除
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
        title="农庄作物目录"
        extra={
          <Space>
            <span style={{ color: '#999' }}>新增后玩家端自动生效</span>
            {canManage && (
              <Button type="primary" onClick={openCreate}>
                新增作物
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
        title={editing ? `编辑作物 · ${editing.nameZh}` : '新增作物'}
        form={form}
        initialValues={initial}
        onOk={handleSubmit}
        onCancel={() => setFormOpen(false)}
        width={620}
      >
        <Form.Item
          name="cropCode"
          label="作物编码"
          rules={[
            { required: true, message: '请输入作物编码' },
            { pattern: /^[a-z][a-z0-9_]{1,31}$/, message: '小写字母开头，可含数字与下划线，长度 2-32' },
          ]}
          extra="平台内唯一；创建后玩家存档按此编码识别，建议不要随意修改"
        >
          <Input placeholder="qingcai" maxLength={32} disabled={Boolean(editing)} />
        </Form.Item>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="nameZh" label="中文名" rules={[{ required: true, message: '请输入中文名' }]} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
          <Form.Item name="nameEn" label="英文名" rules={[{ required: true, message: '请输入英文名' }]} style={{ flex: 1 }}>
            <Input maxLength={64} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="season" label="适种季" rules={[{ required: true }]} style={{ flex: 1 }}>
            <Select options={SEASON_OPTIONS} />
          </Form.Item>
          <Form.Item name="sortNo" label="排序" style={{ flex: 1 }}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="growSeconds" label="全熟秒数" rules={[{ required: true, message: '请输入秒数' }]} style={{ flex: 1 }}>
            <InputNumber min={1} max={86400} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="waterBoost" label="浇水缩短" rules={[{ required: true, message: '请输入比例' }]} style={{ flex: 1 }}>
            <InputNumber min={0} max={0.9} step={0.05} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="yieldAmount" label="收获数量" rules={[{ required: true, message: '请输入数量' }]} style={{ flex: 1 }}>
            <InputNumber min={1} max={999} style={{ width: '100%' }} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item
            name="leafColor"
            label="苗期颜色"
            rules={[{ required: true }, { pattern: /^#[0-9a-fA-F]{6}$/, message: '#RRGGBB' }]}
            style={{ flex: 1 }}
          >
            <Input maxLength={7} placeholder="#6f9a45" />
          </Form.Item>
          <Form.Item
            name="ripeColor"
            label="成熟颜色"
            rules={[{ required: true }, { pattern: /^#[0-9a-fA-F]{6}$/, message: '#RRGGBB' }]}
            style={{ flex: 1 }}
          >
            <Input maxLength={7} placeholder="#a8c95a" />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="plantHeight" label="株高（米）" rules={[{ required: true }]} style={{ flex: 1 }}>
            <InputNumber min={0.2} max={2} step={0.05} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="stemWidth" label="茎粗（米）" rules={[{ required: true }]} style={{ flex: 1 }}>
            <InputNumber min={0.02} max={0.2} step={0.01} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="leafCount" label="叶片数" rules={[{ required: true }]} style={{ flex: 1 }}>
            <InputNumber min={1} max={8} style={{ width: '100%' }} />
          </Form.Item>
        </Space>
        <Space size={12} style={{ display: 'flex' }}>
          <Form.Item name="leafWidth" label="叶宽（米）" rules={[{ required: true }]} style={{ flex: 1 }}>
            <InputNumber min={0.05} max={0.6} step={0.01} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="leafLength" label="叶长（米）" rules={[{ required: true }]} style={{ flex: 1 }}>
            <InputNumber min={0.1} max={1} step={0.05} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="fruitSize"
            label="果实直径（米）"
            rules={[{ required: true }]}
            extra="0 表示不结果"
            style={{ flex: 1 }}
          >
            <InputNumber min={0} max={1} step={0.05} style={{ width: '100%' }} />
          </Form.Item>
        </Space>
        <Form.Item label="图标地址" extra="可空；站内文件地址需登录态预览，玩家端 3D 仍按形态参数渲染">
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
                <Button>上传图片</Button>
              </Upload>
            )}
          </Space.Compact>
          <div style={{ marginTop: 8 }}>
            <CropIcon url={iconUrl} size={48} />
          </div>
        </Form.Item>
        <Form.Item name="description" label="说明">
          <Input.TextArea rows={2} maxLength={500} showCount />
        </Form.Item>
        <Form.Item name="enabled" label="立即上架" valuePropName="checked">
          <Switch />
        </Form.Item>
      </FormModal>
    </>
  );
}

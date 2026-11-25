// 零件主档新增/编辑弹窗
import { useEffect, useState } from 'react';
import { Col, Form, Input, Modal, Row, Select, message } from 'antd';
import {
  getCategoryTree,
  savePart,
  type PartCategory,
  type PartType,
  type PdmPart,
  type SourceType,
} from '../../api/part';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/messages';

/** 零件类型 → 词条键（模块级只存键，渲染期现翻） */
const PART_TYPE_LABEL_KEYS: Record<PartType, MessageKey> = {
  PRODUCT: 'part.typeProduct',
  ASSEMBLY: 'part.typeAssembly',
  PART: 'part.typePart',
  RAW_MATERIAL: 'part.typeRawMaterial',
};

/** 来源类型 → 词条键 */
const SOURCE_TYPE_LABEL_KEYS: Record<SourceType, MessageKey> = {
  STANDARD: 'part.sourceStandard',
  COMMON: 'part.sourceCommon',
  UNIQUE: 'part.sourceUnique',
};

/** 表单值 */
interface PartFormValues {
  code: string;
  name: string;
  partType?: PartType;
  sourceType?: SourceType;
  material?: string;
  spec?: string;
  uom?: string;
  categoryCode?: string;
  erpItemCode?: string;
  status: 'ENABLED' | 'DISABLED';
  remark?: string;
}

interface PartFormProps {
  /** 弹窗可见性 */
  open: boolean;
  /** 编辑对象，为空表示新增 */
  initial: PdmPart | null;
  /** 取消回调 */
  onCancel: () => void;
  /** 保存成功回调 */
  onSaved: () => void;
}

/**
 * 将分类树摊平为下拉选项。
 *
 * @param nodes 分类树
 * @param depth 层级
 * @returns 选项
 */
function flattenCategories(nodes: PartCategory[], depth = 0): { value: string; label: string }[] {
  return nodes.flatMap((node) => [
    { value: node.code, label: `${'  '.repeat(depth)}${node.name} (${node.code})` },
    ...flattenCategories(node.children ?? [], depth + 1),
  ]);
}

export default function PartForm({ open, initial, onCancel, onSaved }: PartFormProps) {
  const { t } = useI18n();
  const partTypeOptions = (Object.keys(PART_TYPE_LABEL_KEYS) as PartType[]).map((value) => ({
    value,
    label: t(PART_TYPE_LABEL_KEYS[value]),
  }));
  const sourceTypeOptions = (Object.keys(SOURCE_TYPE_LABEL_KEYS) as SourceType[]).map((value) => ({
    value,
    label: t(SOURCE_TYPE_LABEL_KEYS[value]),
  }));
  const statusOptions = (['ENABLED', 'DISABLED'] as const).map((value) => ({
    value,
    label: t(value === 'ENABLED' ? 'part.statusEnabled' : 'part.statusDisabled'),
  }));
  const [form] = Form.useForm<PartFormValues>();
  const [categories, setCategories] = useState<{ value: string; label: string }[]>([]);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      form.setFieldsValue(initial);
    } else {
      form.resetFields();
    }
    void getCategoryTree()
      .then((tree) => setCategories(flattenCategories(tree)))
      .catch(() => setCategories([]));
  }, [open, initial, form]);

  const handleOk = async () => {
    const values = await form.validateFields();
    await savePart(values, initial?.id);
    message.success(t('part.saved'));
    form.resetFields();
    onSaved();
  };

  return (
    <Modal
      open={open}
      title={initial ? t('part.editPart') : t('part.addPart')}
      width={720}
      onOk={handleOk}
      onCancel={onCancel}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{ partType: 'PART', sourceType: 'UNIQUE', uom: 'PCS', status: 'ENABLED' }}
      >
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="code"
              label={t('part.code')}
              rules={[{ required: true, message: t('part.codeRequired') }]}
            >
              <Input placeholder={t('part.codePlaceholder')} disabled={Boolean(initial)} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="name"
              label={t('part.name')}
              rules={[{ required: true, message: t('part.nameRequired') }]}
            >
              <Input placeholder={t('part.namePlaceholder')} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="partType" label={t('part.type')}>
              <Select options={partTypeOptions} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="sourceType" label={t('part.sourceType')}>
              <Select options={sourceTypeOptions} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="status" label={t('part.status')}>
              <Select options={statusOptions} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="material" label={t('part.material')}>
              <Input placeholder={t('part.materialPlaceholder')} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="spec" label={t('part.spec')}>
              <Input placeholder={t('part.specPlaceholder')} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="uom" label={t('part.uomLabel')}>
              <Input placeholder="PCS" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="categoryCode" label={t('part.category')}>
              <Select
                allowClear
                showSearch
                options={categories}
                placeholder={t('part.categoryPlaceholder')}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="erpItemCode" label={t('part.erpItemCode')}>
              <Input placeholder={t('part.erpItemCodePlaceholder')} />
            </Form.Item>
          </Col>
          <Col span={24}>
            <Form.Item name="remark" label={t('common.remark')}>
              <Input.TextArea rows={2} placeholder={t('part.optional')} />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Modal>
  );
}

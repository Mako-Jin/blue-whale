// 设计器右侧属性面板（F6）：编辑选中字段属性。
// 数据字段的「关联列 / 存储类型 / 必填 / 长度」来自列元数据（只读）；控件候选按存储类型过滤。
// 使用受控输入直连画布状态（不依赖 Form 实例），避免与画布受控数据冲突。

import {
  Button,
  Empty,
  Input,
  InputNumber,
  Radio,
  Select,
  Space,
  Switch,
  Tag,
  Typography,
} from 'antd';
import type { ReactNode } from 'react';
import type {
  BasicDataType,
  ColumnMeta,
  FieldOption,
  Id,
  SubFieldConfig,
  WidgetType,
} from '../../api/form';
import { useI18n } from '../../i18n';
import {
  BASIC_DATA_TYPES,
  basicTypeLabel,
  isLayoutField,
  widgetCandidates,
  widgetLabel,
  type DesignerField,
} from './types';

/** 简单表单项：标签 + 控件 */
function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ marginBottom: 4, color: '#666' }}>{label}</div>
      {children}
    </div>
  );
}

/** 选项编辑（下拉/单选/多选） */
function OptionEditor({
  options,
  onChange,
}: {
  options?: FieldOption[];
  onChange: (next: FieldOption[]) => void;
}) {
  const { t } = useI18n();
  const list = options ?? [];
  const update = (index: number, patch: Partial<FieldOption>) =>
    onChange(list.map((option, i) => (i === index ? { ...option, ...patch } : option)));
  return (
    <div>
      {list.map((option, index) => (
        <Space key={index} align="baseline" style={{ display: 'flex', marginBottom: 8 }}>
          <Input
            placeholder={t('designer.optionLabel')}
            value={option.optionLabel}
            onChange={(event) => update(index, { optionLabel: event.target.value })}
          />
          <Input
            placeholder={t('designer.optionValue')}
            value={option.optionValue}
            onChange={(event) => update(index, { optionValue: event.target.value })}
          />
          <Button type="text" danger onClick={() => onChange(list.filter((_, i) => i !== index))}>
            {t('common.delete')}
          </Button>
        </Space>
      ))}
      <Button
        type="dashed"
        block
        onClick={() =>
          onChange([...list, { optionLabel: '', optionValue: '', sortNo: list.length }])
        }
      >
        {t('designer.addOption')}
      </Button>
    </div>
  );
}

/** 子表子字段编辑器：添加/删除、key/label/类型/必填 */
function SubFieldEditor({
  children,
  onChange,
}: {
  children?: SubFieldConfig[];
  onChange: (next: SubFieldConfig[]) => void;
}) {
  const { t } = useI18n();
  const list = children ?? [];
  const update = (index: number, patch: Partial<SubFieldConfig>) =>
    onChange(list.map((child, i) => (i === index ? { ...child, ...patch } : child)));
  return (
    <div>
      {list.length === 0 ? (
        <Typography.Text type="secondary">{t('designer.noSubFields')}</Typography.Text>
      ) : null}
      {list.map((child, index) => (
        <div
          key={index}
          style={{ border: '1px solid #f0f0f0', borderRadius: 4, padding: 8, marginBottom: 8 }}
        >
          <Space direction="vertical" size={6} style={{ width: '100%' }}>
            <Space wrap>
              <Input
                style={{ width: 150 }}
                placeholder={t('designer.subFieldKey')}
                value={child.key}
                onChange={(event) => update(index, { key: event.target.value })}
              />
              <Input
                style={{ width: 110 }}
                placeholder={t('designer.subFieldLabel')}
                value={child.label}
                onChange={(event) => update(index, { label: event.target.value })}
              />
            </Space>
            <Space wrap>
              <Select
                style={{ width: 110 }}
                value={child.type}
                options={BASIC_DATA_TYPES.map((type) => ({
                  value: type,
                  label: basicTypeLabel(type),
                }))}
                onChange={(value: BasicDataType) => update(index, { type: value })}
              />
              <Typography.Text type="secondary">
                {t('designer.subFieldRequired')}
              </Typography.Text>
              <Switch
                size="small"
                checked={child.required === true}
                onChange={(checked) => update(index, { required: checked })}
              />
              <Button
                type="link"
                danger
                onClick={() => onChange(list.filter((_, i) => i !== index))}
              >
                {t('common.delete')}
              </Button>
            </Space>
          </Space>
        </div>
      ))}
      <Button
        type="dashed"
        block
        onClick={() => onChange([...list, { key: '', label: '', type: 'text', required: false }])}
      >
        {t('designer.addSubField')}
      </Button>
    </div>
  );
}

interface PropertyPanelProps {
  field: DesignerField | null;
  columnsById: Map<Id, ColumnMeta>;
  onChange: (patch: Partial<DesignerField>) => void;
}

export default function PropertyPanel({ field, columnsById, onChange }: PropertyPanelProps) {
  const { t } = useI18n();
  if (!field) {
    return <Empty description={t('designer.selectField')} image={Empty.PRESENTED_IMAGE_SIMPLE} />;
  }

  const layout = isLayoutField(field);
  const column = field.columnMetaId != null ? columnsById.get(field.columnMetaId) : undefined;
  const dataType = column?.dataType ?? field.dataType;
  const columnCode = column?.columnCode ?? field.columnCode;
  const required = column?.required ?? field.required;
  const maxLength = column?.length ?? field.maxLength;

  const spanEditor = (
    <Radio.Group
      value={field.colSpan ?? 24}
      onChange={(event) => onChange({ colSpan: event.target.value })}
      optionType="button"
      buttonStyle="solid"
      options={[
        { label: t('designer.spanFull'), value: 24 },
        { label: t('designer.spanHalf'), value: 12 },
      ]}
    />
  );

  // 布局字段：仅文本与栅格可编辑
  if (layout) {
    return (
      <div>
        <Item label={t('designer.widgetType')}>
          <Tag>{field.widgetType ? widgetLabel(field.widgetType) : t('designer.layoutTag')}</Tag>
        </Item>
        <Item
          label={
            field.widgetType === 'title'
              ? t('designer.titleText')
              : field.widgetType === 'text-note'
                ? t('designer.noteText')
                : t('designer.text')
          }
        >
          <Input
            value={field.fieldLabel}
            onChange={(event) => onChange({ fieldLabel: event.target.value })}
          />
        </Item>
        <Item label={t('designer.spanWidth')}>{spanEditor}</Item>
        <Typography.Text type="secondary">{t('designer.layoutNote')}</Typography.Text>
      </div>
    );
  }

  const showOptions =
    field.widgetType === 'select' ||
    field.widgetType === 'radio' ||
    field.widgetType === 'checkbox';
  const isAttachment = dataType === 'attachment' || field.widgetType === 'attachment';
  const isSubtable = dataType === 'subtable' || field.widgetType === 'subtable';

  return (
    <div>
      <Item label={t('designer.fieldLabel')}>
        <Input
          value={field.fieldLabel}
          onChange={(event) => onChange({ fieldLabel: event.target.value })}
        />
      </Item>
      <Item label={t('designer.linkedColumn')}>
        <Space wrap>
          <Tag color="blue">{columnCode ?? '-'}</Tag>
          <Tag>{dataType ?? '-'}</Tag>
          {required === 1 ? (
            <Tag color="red">{t('required.yes')}</Tag>
          ) : (
            <Tag>{t('required.no')}</Tag>
          )}
          {maxLength != null ? (
            <Tag>
              {t('table.length')} {maxLength}
            </Tag>
          ) : null}
        </Space>
      </Item>
      <Item label={t('designer.widgetType')}>
        <Select
          style={{ width: '100%' }}
          value={field.widgetType}
          onChange={(value: WidgetType) => onChange({ widgetType: value })}
          options={widgetCandidates(dataType).map((widget) => ({
            value: widget,
            label: widgetLabel(widget),
          }))}
        />
      </Item>
      <Item label={t('designer.spanWidth')}>{spanEditor}</Item>
      <Item label={t('designer.listDisplay')}>
        <Switch
          checked={field.showInList !== 0}
          onChange={(checked) => onChange({ showInList: checked ? 1 : 0 })}
        />
      </Item>
      <Item label={t('designer.formDisplay')}>
        <Switch
          checked={field.showInForm !== 0}
          onChange={(checked) => onChange({ showInForm: checked ? 1 : 0 })}
        />
      </Item>
      <Item label={t('designer.editable')}>
        <Switch
          checked={field.editable !== 0}
          onChange={(checked) => onChange({ editable: checked ? 1 : 0 })}
        />
      </Item>
      <Item label={t('designer.placeholder')}>
        <Input
          value={field.placeholder}
          onChange={(event) => onChange({ placeholder: event.target.value })}
        />
      </Item>
      <Item label={t('designer.defaultValue')}>
        <Input
          value={field.defaultValue}
          onChange={(event) => onChange({ defaultValue: event.target.value })}
        />
      </Item>
      {showOptions ? (
        <Item label={t('designer.options')}>
          <OptionEditor options={field.options} onChange={(next) => onChange({ options: next })} />
        </Item>
      ) : null}
      {isAttachment ? (
        <>
          <Item label={t('designer.multipleFiles')}>
            <Switch
              checked={field.multiple !== false}
              onChange={(checked) => onChange({ multiple: checked })}
            />
          </Item>
          <Item label={t('designer.maxFiles')}>
            <InputNumber
              min={0}
              style={{ width: '100%' }}
              value={field.maxCount ?? 0}
              onChange={(value) => onChange({ maxCount: typeof value === 'number' ? value : 0 })}
            />
          </Item>
          <Item label={t('designer.acceptFiles')}>
            <Input
              value={field.accept}
              placeholder={t('designer.acceptPlaceholder')}
              onChange={(event) => onChange({ accept: event.target.value })}
            />
          </Item>
        </>
      ) : null}
      {isSubtable ? (
        <>
          <Item label={t('designer.subFields')}>
            <SubFieldEditor
              children={field.children}
              onChange={(next) => onChange({ children: next })}
            />
          </Item>
          <Item label={t('designer.minRows')}>
            <InputNumber
              min={0}
              style={{ width: '100%' }}
              value={field.minRows ?? 0}
              onChange={(value) => onChange({ minRows: typeof value === 'number' ? value : 0 })}
            />
          </Item>
          <Item label={t('designer.maxRows')}>
            <InputNumber
              min={0}
              style={{ width: '100%' }}
              value={field.maxRows ?? 0}
              onChange={(value) => onChange({ maxRows: typeof value === 'number' ? value : 0 })}
            />
          </Item>
        </>
      ) : null}
    </div>
  );
}

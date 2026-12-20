// 课程详情页：章节 / 课件树维护 + 报名 + 进度上报。
//
// 发布态课程内容冻结（后端强校验），界面在 PUBLISHED 态隐藏编辑入口。

import { parseEntityId } from '@bluewhale/whale-common-tools';
import {
  Button,
  Card,
  Collapse,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Progress,
  Select,
  Space,
  Tag,
  message,
} from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  addChapter,
  addWare,
  changeCourseStatus,
  courseDetail,
  enroll,
  removeChapter,
  removeWare,
  reportProgress,
  type CourseDetail,
} from '../api/course';
import { getCurrentUser, hasPermission } from '../api/client';
import { useI18n } from '../i18n';
import { PUBLISH_STATUS, tagOf } from '../utils/tag';

export default function CourseDetailPage() {
  const { id: idParam } = useParams();
  const id = parseEntityId(idParam);
  const navigate = useNavigate();
  const { t } = useI18n();
  const [detail, setDetail] = useState<CourseDetail | null>(null);
  const [chapterForm] = Form.useForm();
  const [wareForm] = Form.useForm();
  const [chapterOpen, setChapterOpen] = useState(false);
  const [wareTarget, setWareTarget] = useState<number | null>(null);

  const canChapter = hasPermission('sys:lms:chapter:manage');
  const canWare = hasPermission('sys:lms:ware:manage');
  const canEnroll = hasPermission('sys:lms:learning:enroll');
  const canProgress = hasPermission('sys:lms:learning:progress');
  const canStatus = hasPermission('sys:lms:course:status');

  const load = useCallback(async () => {
    if (!id) {
      return;
    }
    setDetail(await courseDetail(id));
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const editable = detail ? detail.course.status === 'DRAFT' : false;

  const onAddChapter = async (values: { title: string; remark?: string }) => {
    if (!id) {
      return;
    }
    await addChapter(id, values);
    message.success(t('course.addedChapter'));
    setChapterOpen(false);
    chapterForm.resetFields();
    await load();
  };

  const onAddWare = async (values: {
    name: string;
    wareType: string;
    fileRefId?: string;
    linkUrl?: string;
  }) => {
    if (!wareTarget) {
      return;
    }
    await addWare(wareTarget, values);
    message.success(t('course.addedWare'));
    setWareTarget(null);
    wareForm.resetFields();
    await load();
  };

  const onEnroll = async () => {
    if (!id) {
      return;
    }
    const view = await enroll(id);
    message.success(t('course.enrolled', { percent: view.overallPercent ?? 0 }));
    await load();
  };

  const onReport = async (chapterId: number) => {
    if (!id) {
      return;
    }
    await reportProgress(id, chapterId, 100);
    message.success(t('course.progressReported'));
    await load();
  };

  if (!detail) {
    return <Card loading />;
  }

  const { course } = detail;

  return (
    <Space direction="vertical" style={{ width: '100%' }} size={12}>
      <Card
        title={
          <Space>
            <span>{course.title}</span>
            <Tag color={tagOf(PUBLISH_STATUS, course.status, t).color}>
              {tagOf(PUBLISH_STATUS, course.status, t).label}
            </Tag>
          </Space>
        }
        extra={
          <Space>
            {canStatus && course.status === 'DRAFT' && (
              <Popconfirm
                title={t('course.publishConfirm')}
                onConfirm={async () => {
                  await changeCourseStatus(course.id, 'PUBLISH');
                  message.success(t('course.published'));
                  await load();
                }}
              >
                <Button size="small" type="primary">
                  {t('course.publish')}
                </Button>
              </Popconfirm>
            )}
            {canStatus && course.status === 'PUBLISHED' && (
              <Popconfirm
                title={t('course.archiveConfirm')}
                onConfirm={async () => {
                  await changeCourseStatus(course.id, 'ARCHIVE');
                  message.success(t('course.archived'));
                  await load();
                }}
              >
                <Button size="small">{t('course.archive')}</Button>
              </Popconfirm>
            )}
            {canEnroll && course.status === 'PUBLISHED' && (
              <Button size="small" type="primary" onClick={() => void onEnroll()}>
                {t('course.enroll')}
              </Button>
            )}
            <Button size="small" onClick={() => navigate('/course')}>
              {t('common.back')}
            </Button>
          </Space>
        }
      >
        <Space direction="vertical" size={4}>
          <span>{t('course.codeLine', { code: course.courseCode })}</span>
          {course.category && <span>{t('course.categoryLine', { value: course.category })}</span>}
          {course.lecturer && <span>{t('course.lecturerLine', { value: course.lecturer })}</span>}
          {course.description && <span>{t('course.descLine', { value: course.description })}</span>}
        </Space>
      </Card>

      <Card
        title={t('course.chaptersTitle', { count: detail.chapterCount })}
        extra={
          canChapter &&
          editable && (
            <Button size="small" type="primary" onClick={() => setChapterOpen(true)}>
              {t('course.addChapter')}
            </Button>
          )
        }
      >
        {detail.chapters.length === 0 ? (
          <Empty description={t('course.noChapters')} />
        ) : (
          <Collapse
            items={detail.chapters.map((chapter) => ({
              key: String(chapter.id),
              label: (
                <Space>
                  <span>
                    {chapter.sortNo}. {chapter.title}
                  </span>
                  {canProgress && course.status === 'PUBLISHED' && (
                    <Button
                      size="small"
                      type="link"
                      onClick={(event) => {
                        event.stopPropagation();
                        void onReport(chapter.id);
                      }}
                    >
                      {t('course.complete100')}
                    </Button>
                  )}
                  {canChapter && editable && (
                    <Popconfirm
                      title={t('course.deleteChapterConfirm')}
                      onConfirm={async () => {
                        await removeChapter(chapter.id);
                        message.success(t('course.chapterDeleted'));
                        await load();
                      }}
                    >
                      <Button
                        size="small"
                        type="link"
                        danger
                        onClick={(event) => event.stopPropagation()}
                      >
                        {t('course.deleteChapter')}
                      </Button>
                    </Popconfirm>
                  )}
                </Space>
              ),
              children: (
                <Space direction="vertical" style={{ width: '100%' }} size={8}>
                  {chapter.wares.length === 0 && (
                    <Empty description={t('course.noWares')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
                  )}
                  {chapter.wares.map((ware) => (
                    <Space key={ware.id} style={{ width: '100%', justifyContent: 'space-between' }}>
                      <Space size={8}>
                        <Tag>{ware.wareType}</Tag>
                        <span>{ware.name}</span>
                        {ware.linkUrl && (
                          <a href={ware.linkUrl} target="_blank" rel="noreferrer">
                            {t('course.openLink')}
                          </a>
                        )}
                        {ware.fileRefId && (
                          <span style={{ color: '#999' }}>
                            {t('course.fileRef', { id: ware.fileRefId })}
                          </span>
                        )}
                      </Space>
                      {canWare && editable && (
                        <Popconfirm
                          title={t('course.deleteWareConfirm')}
                          onConfirm={async () => {
                            await removeWare(ware.id);
                            message.success(t('course.wareDeleted'));
                            await load();
                          }}
                        >
                          <Button size="small" type="link" danger>
                            {t('common.delete')}
                          </Button>
                        </Popconfirm>
                      )}
                    </Space>
                  ))}
                  {canWare && editable && (
                    <Button size="small" onClick={() => setWareTarget(chapter.id)}>
                      {t('course.addWare')}
                    </Button>
                  )}
                </Space>
              ),
            }))}
          />
        )}
      </Card>

      <Modal
        title={t('course.addChapter')}
        open={chapterOpen}
        onCancel={() => setChapterOpen(false)}
        onOk={() => chapterForm.submit()}
      >
        <Form form={chapterForm} layout="vertical" onFinish={onAddChapter}>
          <Form.Item
            name="title"
            label={t('course.chapterTitle')}
            rules={[{ required: true, message: t('course.chapterTitleRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t('course.addWare')}
        open={wareTarget !== null}
        onCancel={() => setWareTarget(null)}
        onOk={() => wareForm.submit()}
      >
        <Form form={wareForm} layout="vertical" onFinish={onAddWare}>
          <Form.Item
            name="name"
            label={t('course.wareName')}
            rules={[{ required: true, message: t('course.wareNameRequired') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="wareType"
            label={t('common.type')}
            rules={[{ required: true, message: t('course.typeRequired') }]}
          >
            <Select
              options={[
                { value: 'DOCUMENT', label: t('course.wareDocument') },
                { value: 'VIDEO', label: t('course.wareVideo') },
                { value: 'LINK', label: t('course.wareLink') },
              ]}
              onChange={() => wareForm.setFieldsValue({ fileRefId: undefined, linkUrl: undefined })}
            />
          </Form.Item>
          <Form.Item noStyle shouldUpdate={(prev, next) => prev.wareType !== next.wareType}>
            {({ getFieldValue }) =>
              getFieldValue('wareType') === 'LINK' ? (
                <Form.Item
                  name="linkUrl"
                  label={t('course.linkUrl')}
                  rules={[{ required: true, message: t('course.urlRequired') }]}
                >
                  <Input placeholder="https://" />
                </Form.Item>
              ) : (
                <Form.Item
                  name="fileRefId"
                  label={t('course.fileRefLabel')}
                  rules={[{ required: true, message: t('course.fileRefRequired') }]}
                >
                  <Input placeholder={t('course.fileRefPlaceholder')} />
                </Form.Item>
              )
            }
          </Form.Item>
        </Form>
      </Modal>

      {/* 报名后可在「我的学习」页查看整体进度（当前用户即学员） */}
      {course.status === 'PUBLISHED' && getCurrentUser() && (
        <Card size="small" title={t('course.overallProgressTitle')}>
          <Progress percent={0} status="normal" />
          <span style={{ color: '#999' }}>{t('course.progressNote')}</span>
        </Card>
      )}
    </Space>
  );
}

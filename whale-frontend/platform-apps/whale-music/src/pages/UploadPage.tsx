// 上传作品：签署《版权无争议协议》→ 上传音频 / 封面 → 填写元数据 → 选择公开或自听 → 提交

import {
  Alert,
  App,
  Button,
  Card,
  Checkbox,
  Form,
  Input,
  Modal,
  Radio,
  Result,
  Select,
  Space,
  Typography,
  Upload,
} from 'antd';
import type { UploadFile } from 'antd';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { hasPermission } from '../api/client';
import { readAudioDuration, uploadFile } from '../api/file';
import {
  acceptAgreement,
  getCurrentAgreement,
  getMeta,
  listTags,
  pageAlbums,
  pageArtists,
  uploadSong,
  type AgreementView,
  type AlbumView,
  type ArtistView,
  type MusicMeta,
  type SongVisibility,
  type TagView,
} from '../api/music';
import { useI18n } from '../i18n';
import type { MessageKey } from '../i18n/messages';
import { LANGUAGE_OPTIONS } from '../utils/enumOptions';

/** 协议正文（版本由服务端下发，正文随版本在应用内维护）：只存词条键，渲染时现翻 */
const AGREEMENT_KEYS: MessageKey[] = [
  'upload.agreement.1',
  'upload.agreement.2',
  'upload.agreement.3',
  'upload.agreement.4',
  'upload.agreement.5',
];

interface UploadFormValues {
  artistId: number;
  albumId?: number;
  title: string;
  subtitle?: string;
  language?: string;
  visibility: SongVisibility;
  tagIds?: number[];
  lyricText?: string;
}

export default function UploadPage() {
  const { t } = useI18n();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const [form] = Form.useForm<UploadFormValues>();

  const [meta, setMeta] = useState<MusicMeta | null>(null);
  const [agreement, setAgreement] = useState<AgreementView | null>(null);
  const [agreementOpen, setAgreementOpen] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [accepting, setAccepting] = useState(false);

  const [tags, setTags] = useState<TagView[]>([]);
  const [artists, setArtists] = useState<ArtistView[]>([]);
  const [albums, setAlbums] = useState<AlbumView[]>([]);
  const [selectedArtistId, setSelectedArtistId] = useState<number | undefined>(undefined);

  const [audioFileId, setAudioFileId] = useState<number | undefined>(undefined);
  const [audioName, setAudioName] = useState<string>('');
  const [durationMs, setDurationMs] = useState<number | undefined>(undefined);
  const [uploadingAudio, setUploadingAudio] = useState(false);

  const [coverFileId, setCoverFileId] = useState<number | undefined>(undefined);
  const [coverName, setCoverName] = useState<string>('');
  const [uploadingCover, setUploadingCover] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const canUpload = hasPermission('sys:music:upload');

  useEffect(() => {
    if (!canUpload) {
      return;
    }
    getMeta()
      .then(setMeta)
      .catch((error) =>
        message.error(error instanceof Error ? error.message : t('runtime.metaLoadFailed')),
      );
    getCurrentAgreement()
      .then((status) => {
        setAgreement(status);
        if (!status.accepted) {
          setAgreementOpen(true);
        }
      })
      .catch((error) =>
        message.error(error instanceof Error ? error.message : t('runtime.agreementLoadFailed')),
      );
    listTags()
      .then(setTags)
      .catch((error) =>
        message.error(error instanceof Error ? error.message : t('runtime.tagsLoadFailed')),
      );
    pageArtists({ current: 1, size: 200 })
      .then((result) => setArtists(result.records))
      .catch((error) =>
        message.error(error instanceof Error ? error.message : t('runtime.artistsLoadFailed')),
      );
    pageAlbums({ current: 1, size: 200 })
      .then((result) => setAlbums(result.records))
      .catch((error) =>
        message.error(error instanceof Error ? error.message : t('runtime.albumsLoadFailed')),
      );
  }, [canUpload, message, t]);

  const handleAccept = async () => {
    if (!agreement) {
      return;
    }
    if (!agreed) {
      message.warning(t('runtime.agreementCheckRequired'));
      return;
    }
    setAccepting(true);
    try {
      const status = await acceptAgreement(agreement.agreementVersion);
      setAgreement(status);
      setAgreementOpen(false);
      message.success(t('runtime.agreementSigned'));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.agreementSignFailed'));
    } finally {
      setAccepting(false);
    }
  };

  const handleAudioSelect = async (file: UploadFile | File) => {
    const raw = file instanceof File ? file : (file.originFileObj as File | undefined);
    if (!raw) {
      message.error(t('runtime.audioReadFailed'));
      return;
    }
    setUploadingAudio(true);
    try {
      const uploaded = await uploadFile(raw);
      const duration = await readAudioDuration(raw);
      setAudioFileId(uploaded.id);
      setAudioName(uploaded.originalName ?? raw.name);
      setDurationMs(duration);
      message.success(t('runtime.audioUploaded'));
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.audioUploadFailed'));
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleCoverSelect = (file: File) => {
    setUploadingCover(true);
    uploadFile(file)
      .then((uploaded) => {
        setCoverFileId(uploaded.id);
        setCoverName(uploaded.originalName ?? file.name);
        message.success(t('runtime.coverUploaded'));
      })
      .catch((error) =>
        message.error(error instanceof Error ? error.message : t('runtime.coverUploadFailed')),
      )
      .finally(() => setUploadingCover(false));
  };

  const handleSubmit = async (values: UploadFormValues) => {
    if (!agreement?.accepted) {
      setAgreementOpen(true);
      message.warning(t('runtime.agreementRequired'));
      return;
    }
    if (!audioFileId) {
      message.warning(t('runtime.audioRequired'));
      return;
    }
    setSubmitting(true);
    try {
      await uploadSong({
        artistId: values.artistId,
        albumId: values.albumId,
        title: values.title,
        subtitle: values.subtitle || undefined,
        language: values.language || undefined,
        visibility: values.visibility || 'PUBLIC',
        tagIds: values.tagIds?.length ? values.tagIds : undefined,
        lyricText: values.lyricText || undefined,
        audioFileId,
        coverFileId,
        durationMs,
      });
      message.success(t('runtime.songPublished'));
      form.resetFields();
      setAudioFileId(undefined);
      setAudioName('');
      setDurationMs(undefined);
      setCoverFileId(undefined);
      setCoverName('');
      setSelectedArtistId(undefined);
      navigate('/mine');
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('runtime.songUploadFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  if (!canUpload) {
    return (
      <Result
        status="403"
        title={t('upload.forbiddenTitle')}
        subTitle={t('upload.forbiddenSub')}
        extra={
          <Button type="primary" onClick={() => navigate('/library')}>
            {t('song.backToLibrary')}
          </Button>
        }
      />
    );
  }

  const albumOptions = albums
    .filter((album) => (selectedArtistId ? album.artistId === selectedArtistId : true))
    .map((album) => ({ value: album.id, label: album.title }));

  const agreementText = AGREEMENT_KEYS.map((key) => t(key)).join('\n');

  return (
    <div className="music-upload-card">
      <Card
        title={t('upload.title')}
        extra={
          agreement?.accepted ? (
            <Typography.Text type="secondary">
              {t('upload.signed', { version: agreement.agreementVersion })}
            </Typography.Text>
          ) : (
            <Button size="small" danger onClick={() => setAgreementOpen(true)}>
              {t('upload.pending')}
            </Button>
          )
        }
      >
        <Alert
          className="music-upload-tip"
          type="warning"
          showIcon
          message={t('upload.alertTitle')}
          description={t('upload.alertDesc')}
        />
        {meta && (
          <Typography.Paragraph type="secondary">
            {t('upload.meta', {
              version: meta.agreementVersion ?? '-',
              formats: meta.audioFormats?.join(' / ') ?? '-',
              size: meta.uploadMaxBytes
                ? `${Math.round(meta.uploadMaxBytes / 1024 / 1024)} MB`
                : '-',
            })}
          </Typography.Paragraph>
        )}

        <Form form={form} layout="vertical" onFinish={(values) => void handleSubmit(values)}>
          <Form.Item label={t('upload.audioLabel')}>
            <Space>
              <Upload
                showUploadList={false}
                accept="audio/*"
                beforeUpload={(file) => {
                  void handleAudioSelect(file);
                  return false;
                }}
              >
                <Button loading={uploadingAudio}>
                  {audioFileId ? t('upload.audioReselect') : t('upload.audioSelect')}
                </Button>
              </Upload>
              {audioName && (
                <Typography.Text>
                  {audioName}
                  {durationMs
                    ? t('upload.audioDuration', { seconds: Math.round(durationMs / 1000) })
                    : ''}
                </Typography.Text>
              )}
            </Space>
          </Form.Item>

          <Form.Item label={t('upload.coverLabel')}>
            <Space>
              <Upload
                showUploadList={false}
                accept="image/*"
                beforeUpload={(file) => {
                  handleCoverSelect(file);
                  return false;
                }}
              >
                <Button loading={uploadingCover}>
                  {coverFileId ? t('upload.coverReselect') : t('upload.coverSelect')}
                </Button>
              </Upload>
              {coverName && <Typography.Text>{coverName}</Typography.Text>}
            </Space>
          </Form.Item>

          <Form.Item
            name="title"
            label={t('common.songTitle')}
            rules={[{ required: true, message: t('upload.titleRequired') }]}
          >
            <Input maxLength={120} showCount placeholder={t('upload.titlePlaceholder')} />
          </Form.Item>

          <Form.Item name="subtitle" label={t('common.subtitle')}>
            <Input maxLength={200} placeholder={t('upload.subtitlePlaceholder')} />
          </Form.Item>

          <Form.Item
            name="artistId"
            label={t('common.artist')}
            rules={[{ required: true, message: t('upload.artistRequired') }]}
            extra={t('upload.artistExtra')}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder={t('upload.artistPlaceholder')}
              options={artists.map((artist) => ({ value: artist.id, label: artist.name }))}
              onChange={(value: number) => setSelectedArtistId(value)}
            />
          </Form.Item>

          <Form.Item name="albumId" label={t('upload.albumLabel')}>
            <Select
              allowClear
              placeholder={
                selectedArtistId
                  ? t('upload.albumPlaceholder')
                  : t('upload.albumPlaceholderFirst')
              }
              disabled={!selectedArtistId}
              options={albumOptions}
            />
          </Form.Item>

          <Form.Item name="language" label={t('common.language')}>
            <Select
              allowClear
              placeholder={t('common.optional')}
              options={LANGUAGE_OPTIONS.map((item) => ({ value: item.value, label: t(item.key) }))}
            />
          </Form.Item>

          <Form.Item
            name="visibility"
            label={t('common.visibility')}
            initialValue="PUBLIC"
            rules={[{ required: true, message: t('upload.visibilityRequired') }]}
          >
            <Radio.Group>
              <Radio value="PUBLIC">{t('upload.visibilityPublic')}</Radio>
              <Radio value="PRIVATE">{t('upload.visibilityPrivate')}</Radio>
            </Radio.Group>
          </Form.Item>

          <Form.Item name="tagIds" label={t('common.tags')}>
            <Select
              mode="multiple"
              allowClear
              placeholder={t('upload.tagsPlaceholder')}
              maxCount={5}
              options={tags.map((tag) => ({ value: tag.id, label: tag.name }))}
            />
          </Form.Item>

          <Form.Item name="lyricText" label={t('upload.lyricLabel')}>
            <Input.TextArea
              rows={4}
              maxLength={5000}
              showCount
              placeholder={t('common.optional')}
            />
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit" loading={submitting}>
                {t('upload.submit')}
              </Button>
              <Button onClick={() => navigate('/library')}>{t('common.cancel')}</Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>

      <Modal
        open={agreementOpen}
        title={
          agreement
            ? `${agreement.agreementTitle} (${agreement.agreementVersion})`
            : t('upload.agreementTitle')
        }
        okText={t('upload.agreementOk')}
        cancelText={t('upload.agreementCancel')}
        confirmLoading={accepting}
        onOk={() => void handleAccept()}
        onCancel={() => setAgreementOpen(false)}
      >
        <Typography.Paragraph type="secondary">
          {t('upload.agreementHint')}
        </Typography.Paragraph>
        <Typography.Paragraph style={{ whiteSpace: 'pre-line', maxHeight: 260, overflow: 'auto' }}>
          {agreementText}
        </Typography.Paragraph>
        <Checkbox checked={agreed} onChange={(event) => setAgreed(event.target.checked)}>
          {t('upload.agreementCheck')}
        </Checkbox>
      </Modal>
    </div>
  );
}

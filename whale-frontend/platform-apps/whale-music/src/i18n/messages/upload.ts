// 上传作品页：版权协议、文件上传与元数据表单。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const uploadMessages = defineMessages(
  {
    'upload.title': '上传作品',
    'upload.signed': '已签署协议 {version}',
    'upload.pending': '待签署协议',
    'upload.alertTitle': '上传前须签署《版权无争议协议》',
    'upload.alertDesc':
      '请确保你对上传内容拥有完整权利；公开作品由运营事后复核，存在权利争议将被下架。',
    'upload.meta': '当前协议版本 {version}；允许格式 {formats}；单文件上限 {size}',
    'upload.audioLabel': '音频文件（必填）',
    'upload.audioReselect': '重新上传音频',
    'upload.audioSelect': '选择音频文件',
    'upload.audioDuration': '（{seconds} 秒）',
    'upload.coverLabel': '封面（可选）',
    'upload.coverReselect': '重新上传封面',
    'upload.coverSelect': '选择封面图片',
    'upload.titlePlaceholder': '歌曲标题',
    'upload.titleRequired': '请输入歌曲标题',
    'upload.subtitlePlaceholder': '可选，如版本 / 备注',
    'upload.artistPlaceholder': '选择歌手',
    'upload.artistRequired': '请选择歌手',
    'upload.artistExtra': '若列表中没有对应歌手，请联系租户管理员在运营后台新增',
    'upload.albumLabel': '专辑（可选）',
    'upload.albumPlaceholder': '选择该歌手的专辑',
    'upload.albumPlaceholderFirst': '先选择歌手',
    'upload.visibilityRequired': '请选择可见性',
    'upload.visibilityPublic': '公开（租户内可见可播，运营可复核下架）',
    'upload.visibilityPrivate': '仅自听（仅本人可见可播）',
    'upload.tagsPlaceholder': '可选，最多选择 5 个',
    'upload.lyricLabel': '歌词（纯文本）',
    'upload.submit': '上传并发布',
    'upload.forbiddenTitle': '暂无上传权限',
    'upload.forbiddenSub': '上传作品需要 sys:music:upload 权限，请联系租户管理员开通',
    'upload.agreementTitle': '版权无争议协议',
    'upload.agreementOk': '同意并签署',
    'upload.agreementCancel': '暂不签署',
    'upload.agreementHint': '未签署当前版本协议前不能上传作品；同一版本重复签署幂等。',
    'upload.agreementCheck': '我已阅读并同意上述协议，承诺上传内容无版权争议',
    'upload.agreement.1':
      '1. 本人保证所上传的音频、歌词、封面等素材均为本人原创或已取得完整、合法、有效的授权，不存在任何权利争议。',
    'upload.agreement.2':
      '2. 本人对作品内容独立承担全部法律责任；如发生第三方投诉或权利纠纷，本人负责处理并承担相应后果。',
    'upload.agreement.3':
      '3. 平台有权对公开作品进行事后复核，对存在权利争议或违规内容的作品立即下架并保留处理记录。',
    'upload.agreement.4':
      '4. 选择「自听」的作品仅本人可见可播；选择「公开」的作品在租户内可见可播。',
    'upload.agreement.5':
      '5. 本协议按版本管理，签署记录与版本号、签署时间、客户端信息一并留存，用于权利追溯。',
  },
  {
    'upload.title': 'Upload a song',
    'upload.signed': 'Agreement signed: {version}',
    'upload.pending': 'Agreement pending',
    'upload.alertTitle': 'Sign the Copyright Non-dispute Agreement before uploading',
    'upload.alertDesc':
      'Make sure you own all rights to the uploaded content. Public songs are reviewed afterwards by operators and taken down when a dispute arises.',
    'upload.meta':
      'Agreement version {version}; allowed formats {formats}; max file size {size}',
    'upload.audioLabel': 'Audio file (required)',
    'upload.audioReselect': 'Replace audio',
    'upload.audioSelect': 'Choose audio file',
    'upload.audioDuration': '({seconds}s)',
    'upload.coverLabel': 'Cover (optional)',
    'upload.coverReselect': 'Replace cover',
    'upload.coverSelect': 'Choose cover image',
    'upload.titlePlaceholder': 'Song title',
    'upload.titleRequired': 'Please enter the song title',
    'upload.subtitlePlaceholder': 'Optional, e.g. version / notes',
    'upload.artistPlaceholder': 'Select an artist',
    'upload.artistRequired': 'Please select an artist',
    'upload.artistExtra':
      'If the artist is missing, ask your tenant administrator to create it in the operations console.',
    'upload.albumLabel': 'Album (optional)',
    'upload.albumPlaceholder': "Select one of this artist's albums",
    'upload.albumPlaceholderFirst': 'Select an artist first',
    'upload.visibilityRequired': 'Please select the visibility',
    'upload.visibilityPublic': 'Public (visible and playable in the tenant; operators may review)',
    'upload.visibilityPrivate': 'Self-listen only (visible and playable to me only)',
    'upload.tagsPlaceholder': 'Optional, up to 5 tags',
    'upload.lyricLabel': 'Lyrics (plain text)',
    'upload.submit': 'Upload and publish',
    'upload.forbiddenTitle': 'No upload permission',
    'upload.forbiddenSub':
      'Uploading songs requires the sys:music:upload permission. Ask your tenant administrator to grant it.',
    'upload.agreementTitle': 'Copyright Non-dispute Agreement',
    'upload.agreementOk': 'Agree and sign',
    'upload.agreementCancel': 'Not now',
    'upload.agreementHint':
      'You cannot upload before signing the current version; signing the same version again is idempotent.',
    'upload.agreementCheck':
      'I have read and agree to the agreement above, and confirm the upload has no copyright dispute',
    'upload.agreement.1':
      '1. I warrant that the audio, lyrics and cover I upload are my original works or fully, lawfully and validly licensed, with no rights dispute.',
    'upload.agreement.2':
      '2. I bear all legal responsibility for the content; any third-party complaint or rights dispute is handled by me at my own cost.',
    'upload.agreement.3':
      '3. The platform may review public songs afterwards and will take down disputed or non-compliant content immediately, keeping a record of the action.',
    'upload.agreement.4':
      '4. A "self-listen" song is visible and playable to me only; a "public" song is visible and playable within the tenant.',
    'upload.agreement.5':
      '5. This agreement is versioned; the signed version, timestamp and client information are retained for rights tracing.',
  },
);

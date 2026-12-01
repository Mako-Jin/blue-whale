// 应用壳：品牌名、导航、无权限提示。

import { defineMessages } from '@bluewhale/whale-common-i18n';

export const shellMessages = defineMessages(
  {
    'shell.appTitle': '视频中心',
    'shell.navHome': '首页',
    'shell.navShorts': '短视频',
    'shell.navVideos': '视频',
    'shell.navMovies': '电影',
    'shell.navUpload': '上传',
    'shell.navMine': '我的',
    'shell.noBrowsePermission': '暂无浏览权限',
    'shell.browsePermissionHint': '浏览{section}需要 sys:video:browse 权限，请联系租户管理员开通',
    'shell.noUploadPermission': '暂无上传权限',
    'shell.uploadPermissionHint': '上传作品需要 sys:video:upload 权限，请联系租户管理员开通',
    'shell.noManagePermission': '暂无作品管理权限',
    'shell.managePermissionHint': '管理作品需要 sys:video:upload 权限，请联系租户管理员开通',
  },
  {
    'shell.appTitle': 'Video Center',
    'shell.navHome': 'Home',
    'shell.navShorts': 'Shorts',
    'shell.navVideos': 'Videos',
    'shell.navMovies': 'Movies',
    'shell.navUpload': 'Upload',
    'shell.navMine': 'Mine',
    'shell.noBrowsePermission': 'No browse permission',
    'shell.browsePermissionHint':
      'Browsing {section} requires sys:video:browse. Please contact your tenant administrator.',
    'shell.noUploadPermission': 'No upload permission',
    'shell.uploadPermissionHint':
      'Uploading requires sys:video:upload. Please contact your tenant administrator.',
    'shell.noManagePermission': 'No content management permission',
    'shell.managePermissionHint':
      'Managing content requires sys:video:upload. Please contact your tenant administrator.',
  },
);

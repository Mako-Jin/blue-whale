/**
 * Whale BI 嵌入 SDK（M4）
 *
 * 宿主页面引入本脚本后：
 *   const widget = WhaleBI.mount({ el: '#container', src: 'https://bi.example.com/bi/embed/xxx?ticket=...' });
 *   widget.setTheme({ '--bi-bg': '#0b1220' });   // 主题透传到 iframe
 *   widget.refresh();                            // 触发 iframe 重新取数
 *   widget.destroy();                            // 移除 iframe 并解绑监听
 *
 * 通信协议（postMessage，iframe 主动上报）：
 *   iframe → 宿主  whale-bi:ready / whale-bi:height { height }
 *   宿主 → iframe  whale-bi:theme { tokens } / whale-bi:refresh
 *
 * 安全说明：消息里只含高度、编码与 token，不包含任何凭证；ticket 仍在 iframe URL 上，
 * 宿主不要把 ticket 写进 postMessage，避免被同页第三方脚本读取。
 */
(function (global) {
  'use strict';

  var instances = [];

  function findInstance(source) {
    for (var i = 0; i < instances.length; i += 1) {
      if (instances[i].frame.contentWindow === source) {
        return instances[i];
      }
    }
    return null;
  }

  function onMessage(event) {
    var instance = findInstance(event.source);
    if (!instance || !event.data || typeof event.data !== 'object') {
      return;
    }
    if (event.data.type === 'whale-bi:height') {
      var height = Number(event.data.height);
      if (height > 0) {
        instance.frame.style.height = height + 'px';
      }
    }
  }

  function resolveElement(target) {
    if (typeof target === 'string') {
      return document.querySelector(target);
    }
    return target || null;
  }

  function mount(options) {
    var container = resolveElement(options && options.el);
    if (!container) {
      throw new Error('WhaleBI.mount: 容器不存在');
    }
    var frame = document.createElement('iframe');
    frame.src = options.src;
    frame.title = options.title || 'Whale BI';
    frame.setAttribute('frameborder', '0');
    frame.setAttribute('scrolling', 'no');
    frame.style.width = '100%';
    frame.style.height = (options.height || 480) + 'px';
    frame.style.border = 'none';
    frame.allow = 'fullscreen';
    container.appendChild(frame);

    var instance = {
      frame: frame,
      setTheme: function (tokens) {
        if (frame.contentWindow) {
          frame.contentWindow.postMessage({ type: 'whale-bi:theme', tokens: tokens }, '*');
        }
      },
      refresh: function () {
        if (frame.contentWindow) {
          frame.contentWindow.postMessage({ type: 'whale-bi:refresh' }, '*');
        }
      },
      destroy: function () {
        if (frame.parentNode) {
          frame.parentNode.removeChild(frame);
        }
        var index = instances.indexOf(instance);
        if (index >= 0) {
          instances.splice(index, 1);
        }
      },
    };
    instances.push(instance);
    return instance;
  }

  global.addEventListener('message', onMessage);
  global.WhaleBI = { mount: mount };
})(window);

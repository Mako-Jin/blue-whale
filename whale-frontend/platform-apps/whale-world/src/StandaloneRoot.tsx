// 3D 独立运行的根组件：未登录先渲染登录/注册页，登录后再挂载 3D 世界。
//
// 单独成文件而不是写在 main.tsx：入口同时承担 qiankun 生命周期注册，
// 定义 React 组件会触发 react-refresh 的 only-export-components 规则。

import { useEffect, useState } from 'react';
import App from './App';
import { StandaloneLogin } from './StandaloneLogin';
import { bootstrapWorldAuth, getWorldPermissions, getWorldToken } from './worldAuth';

export default function StandaloneRoot() {
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    bootstrapWorldAuth()
      .then((ok) => {
        if (!cancelled) {
          setSignedIn(ok);
          setReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready) {
    return (
      <div className="bww-login-page">
        <div className="bww-login-glow" />
      </div>
    );
  }
  if (!signedIn) {
    return <StandaloneLogin onSignedIn={() => setSignedIn(true)} />;
  }
  return <App getToken={getWorldToken} getPermissions={getWorldPermissions} />;
}

// 3D 独立应用的根组件：未登录先渲染登录/注册页，登录后再挂载 3D 世界。
//
// 单独成文件而不是写在 main.tsx：入口保持纯启动逻辑，组件放在独立文件便于测试与复用。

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

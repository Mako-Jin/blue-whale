#!/usr/bin/env python3
"""本地/联调环境 QA 管理员账号供给（幂等）。

为什么需要
----------
`deploy/backend/.env` 用 `QA_ADMIN_USER` / `QA_ADMIN_PASSWORD` 给 6 个冒烟脚本提供凭据，
但 **`qa_admin` 从来不是 Flyway 种子**：

- auth 的 `V*` 迁移只建菜单/权限/网关白名单，没有一条 `INSERT INTO sys_user`；
- 内置 `admin` 由 `AdminPasswordInitializer` 首启时按随机口令轮换并打印一次，
  拿不到稳定口令给脚本用。

结果是每个新环境都得手工 `INSERT` 一遍，否则全部冒烟脚本 401 —— 而 401 看起来像
「口令错了」，不像「账号不存在」。2026-12-12 BI 链路验收时这个手工动作做了两遍，
故收敛成本脚本。

它不是 CI 门禁（依赖 pymysql/bcrypt、且会写库），而是**一次性的环境准备**：
冒烟脚本自己在 401 时会提示来跑它（见 `scripts/lib/qa_credentials.py`）。

**2026-12-13 起**：正常「起服」路径已由 auth 启动期供给替代——
`QaAccountInitializer` + `QaAccountProvisioner`（`WHALE_QA_ACCOUNT_ENABLED=true` 时按
`QA_ADMIN_USER`/`QA_ADMIN_PASSWORD` 幂等建号，prod profile 恒跳过）。
本脚本只在**不起服务、只想连库修账号**时使用，两处口径（id 段 900000101、角色解析、
BCrypt、三张表）必须保持一致。

用法
----
    python scripts/dev/provision-qa-account.py             # 建或校正（幂等）
    python scripts/dev/provision-qa-account.py --rotate    # 强制重设口令
    python scripts/dev/provision-qa-account.py --dry-run   # 只打印将要做什么
    python scripts/dev/provision-qa-account.py --sql-only  # 只打印等价的 SQL 片段

副作用范围
----------
只写 `bluewhale_auth` 的 `sys_user` / `sys_user_role` / `sys_user_tenant` 三张表，
且只动 `QA_ADMIN_USER` 这一个账号（固定 id 段 900000101 起，避开业务与种子 id）。

安全口径
--------
- 口令只从环境读（`QA_PASSWORD` 优先，其次 `.env` 的 `QA_ADMIN_PASSWORD`），仓库不落明文；
- BCrypt cost=12，与 auth 侧 `PasswordEncoder` 口径一致；
- 默认只接受 loopback 的 MySQL，跨网段需 `PROVISION_ALLOW_REMOTE=1` 显式放行；
- 建完立即经网关真登录一次验证，避免「库里有、但登不上」。

退出码：0 已就绪并验证通过；1 失败；2 已写入但未能验证（网关不可达）。
"""

from __future__ import annotations

import argparse
import os
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "scripts" / "lib"))

import qa_credentials  # noqa: E402

#: 账号固定 id 段起点（900000101 起；用户/角色/租户三行依次占用）
USER_ID_BASE = 900_000_101

#: 默认角色编码（覆盖：QA_ADMIN_ROLE）
DEFAULT_ROLE_CODE = "super_admin"

#: 默认口令加密强度（与 auth 侧 BCrypt 一致）
BCRYPT_ROUNDS = 12


def fail(message: str) -> int:
    """打印失败信息并返回退出码 1。"""
    print(f"[FAIL] {message}", file=sys.stderr)
    return 1


def need_modules():
    """导入 pymysql/bcrypt；缺失时给出可直接复制的安装命令。"""
    try:
        import bcrypt  # noqa: F401
        import pymysql  # noqa: F401
    except ImportError as exc:  # pragma: no cover - 环境相关
        print(f"[SKIP] 缺少依赖：{exc.name}", file=sys.stderr)
        print(
            "       安装（落项目内，不写 C 盘）：\n"
            "       python -m pip install --target .toolchains/py pymysql bcrypt\n"
            "       PYTHONPATH=.toolchains/py python scripts/dev/provision-qa-account.py",
            file=sys.stderr,
        )
        raise SystemExit(2) from exc
    import bcrypt
    import pymysql

    return pymysql, bcrypt


#: `.env` 里给**容器**用的 MySQL 主机别名；宿主侧执行本脚本时要换成回环地址
CONTAINER_HOST_ALIASES = {"host.docker.internal", "mysql", "db", "bw-mysql"}


def db_config(env: dict[str, str]) -> dict:
    """从 `.env` 取 MySQL 连接参数；只允许本地/内网直连。

    `.env` 的 `MYSQL_HOST` 是给容器用的（通常是 `host.docker.internal`），
    宿主侧脚本用它连库会命中别的账号授权（实测 `root'@'host.docker.internal'` 被拒）。
    因此这里把容器别名收敛到回环地址，需要原样使用时用 `PROVISION_MYSQL_HOST` 覆盖。
    """
    host = os.environ.get("PROVISION_MYSQL_HOST") or env.get("MYSQL_HOST") or "127.0.0.1"
    if host in CONTAINER_HOST_ALIASES and os.environ.get("PROVISION_MYSQL_HOST") is None:
        print(f"[INFO] MYSQL_HOST={host} 是容器口径别名，宿主侧改用 127.0.0.1 连接")
        host = "127.0.0.1"
    port = int(env.get("MYSQL_PORT") or 3306)
    if not _is_local(host) and os.environ.get("PROVISION_ALLOW_REMOTE") != "1":
        raise SystemExit(
            fail(
                f"MYSQL_HOST={host} 不是本机回环地址。本脚本会改登录账号，"
                "跨网段执行需显式设置 PROVISION_ALLOW_REMOTE=1"
            )
        )
    return {
        "host": host,
        "port": port,
        "user": env.get("MYSQL_USER") or "root",
        "password": env.get("MYSQL_PASSWORD") or "",
        "database": os.environ.get("AUTH_DB") or "bluewhale_auth",
        "charset": "utf8mb4",
        "autocommit": False,
        "connect_timeout": 5,
    }


def _is_local(host: str) -> bool:
    """判断主机是否为本机口径（含宿主侧访问容器用的 host.docker.internal）。"""
    return bool(
        re.fullmatch(r"127\.0\.0\.1|localhost|::1|host\.docker\.internal|mysql|db", host or "")
    )


def resolve_context(cursor, env: dict[str, str], username_override: str = "") -> dict:
    """解析用户名 / 口令 / 角色 id / 租户 id，缺角色即失败（不猜 id）。"""
    username = username_override or os.environ.get("QA_USERNAME") or env.get("QA_ADMIN_USER") or ""
    password = os.environ.get("QA_PASSWORD") or env.get("QA_ADMIN_PASSWORD") or ""
    if not username:
        raise SystemExit(fail("缺少用户名：设置 .env 的 QA_ADMIN_USER 或环境变量 QA_USERNAME"))
    if not password:
        raise SystemExit(
            fail("缺少口令：设置 .env 的 QA_ADMIN_PASSWORD 或环境变量 QA_PASSWORD（仓库不放默认口令）")
        )

    role_code = os.environ.get("QA_ADMIN_ROLE") or DEFAULT_ROLE_CODE
    cursor.execute(
        "SELECT id, tenant_id FROM sys_role WHERE role_code=%s AND deleted=0 AND status=1",
        (role_code,),
    )
    row = cursor.fetchone()
    if not row:
        raise SystemExit(
            fail(f"角色 {role_code} 不存在或已停用。可指定 QA_ADMIN_ROLE=tenant_admin 等已有角色")
        )
    role_id, role_tenant = int(row[0]), int(row[1])

    tenant_id = int(os.environ.get("QA_ADMIN_TENANT_ID") or role_tenant or 1)
    return {
        "username": username,
        "password": password,
        "role_code": role_code,
        "role_id": role_id,
        "tenant_id": tenant_id,
    }


def next_free_id(cursor, table: str, start: int = USER_ID_BASE) -> int:
    """在 QA 专用 id 段里取第一个空位（从 `start` 起扫描已占用 id）。"""
    cursor.execute(f"SELECT id FROM {table} WHERE id >= %s ORDER BY id", (start,))
    used = {int(row[0]) for row in cursor.fetchall()}
    candidate = start
    while candidate in used:
        candidate += 1
    return candidate


def next_link_id(cursor, table: str) -> int:
    """关联表取 MAX(id)+1（两行写入，避免与用户段 id 混用造成误判）。"""
    cursor.execute(f"SELECT COALESCE(MAX(id), 0) + 1 FROM {table}")
    return int(cursor.fetchone()[0])


def ensure_account(conn, ctx: dict, bcrypt, rotate: bool, dry_run: bool) -> list[str]:
    """建立或校正账号，返回动作清单（空列表表示无需变更）。"""
    actions: list[str] = []
    cursor = conn.cursor()

    cursor.execute(
        "SELECT id, tenant_id, password, status, deleted, must_change_password"
        " FROM sys_user WHERE username=%s",
        (ctx["username"],),
    )
    row = cursor.fetchone()

    if row is None:
        user_id = next_free_id(cursor, "sys_user")
        actions.append(f"创建用户 {ctx['username']}（id={user_id}, tenant={ctx['tenant_id']}）")
        hashed = bcrypt.hashpw(ctx["password"].encode(), bcrypt.gensalt(rounds=BCRYPT_ROUNDS)).decode()
        if not dry_run:
            cursor.execute(
                "INSERT INTO sys_user (id, tenant_id, username, password, must_change_password,"
                " nickname, status, register_source, registered_at, create_time, update_time, deleted)"
                " VALUES (%s,%s,%s,%s,0,%s,1,'SEED',NOW(),NOW(),NOW(),0)",
                (user_id, ctx["tenant_id"], ctx["username"], hashed, f"QA {ctx['username']}"),
            )
    else:
        user_id = int(row[0])
        current_password = row[2] or ""
        password_ok = False
        if not rotate:
            try:
                password_ok = bcrypt.checkpw(ctx["password"].encode(), current_password.encode())
            except ValueError:
                # 非 BCrypt 密文（历史算法）：按「需重设」处理，不静默跳过
                password_ok = False
        if rotate or not password_ok:
            actions.append(
                f"重设 {ctx['username']} 口令（id={user_id}，"
                + ("--rotate 显式要求" if rotate else "库内哈希与 .env 口令不一致")
                + "）"
            )
            hashed = bcrypt.hashpw(ctx["password"].encode(), bcrypt.gensalt(rounds=BCRYPT_ROUNDS)).decode()
            if not dry_run:
                cursor.execute(
                    "UPDATE sys_user SET password=%s, password_updated_time=NOW(),"
                    " update_time=NOW() WHERE id=%s",
                    (hashed, user_id),
                )
        if int(row[3]) != 1 or int(row[4]) != 0:
            actions.append(f"恢复账号可用状态（status={row[3]}, deleted={row[4]} → 1/0）")
            if not dry_run:
                cursor.execute("UPDATE sys_user SET status=1, deleted=0 WHERE id=%s", (user_id,))
        if int(row[1]) != ctx["tenant_id"]:
            actions.append(f"归位租户 {row[1]} → {ctx['tenant_id']}")
            if not dry_run:
                cursor.execute("UPDATE sys_user SET tenant_id=%s WHERE id=%s", (ctx["tenant_id"], user_id))
        if int(row[5]) != 0:
            actions.append("清除 must_change_password（冒烟脚本不走过改密流程）")
            if not dry_run:
                cursor.execute("UPDATE sys_user SET must_change_password=0 WHERE id=%s", (user_id,))

    # 角色绑定：按 (user_id, role_id) 判重，删过再补回
    cursor.execute(
        "SELECT id FROM sys_user_role WHERE user_id=%s AND role_id=%s AND deleted=0",
        (user_id, ctx["role_id"]),
    )
    if not cursor.fetchone():
        actions.append(f"绑定角色 {ctx['role_code']}（role_id={ctx['role_id']}）")
        if not dry_run:
            next_id = next_link_id(cursor, "sys_user_role")
            cursor.execute(
                "INSERT INTO sys_user_role (id, user_id, role_id, subject_type,"
                " create_time, update_time, deleted) VALUES (%s,%s,%s,'USER',NOW(),NOW(),0)",
                (next_id, user_id, ctx["role_id"]),
            )

    # 租户归属：登录时按 sys_user_tenant 校验可选租户
    cursor.execute(
        "SELECT id, status FROM sys_user_tenant WHERE user_id=%s AND tenant_id=%s",
        (user_id, ctx["tenant_id"]),
    )
    tenant_row = cursor.fetchone()
    if not tenant_row:
        actions.append(f"登记租户归属 tenant={ctx['tenant_id']}")
        if not dry_run:
            next_id = next_link_id(cursor, "sys_user_tenant")
            cursor.execute(
                "INSERT INTO sys_user_tenant (id, user_id, tenant_id, status,"
                " create_time, update_time) VALUES (%s,%s,%s,1,NOW(),NOW())",
                (next_id, user_id, ctx["tenant_id"]),
            )
    elif int(tenant_row[1]) != 1:
        actions.append("恢复租户归属可用状态")
        if not dry_run:
            cursor.execute("UPDATE sys_user_tenant SET status=1 WHERE id=%s", (tenant_row[0],))

    return actions


def main() -> int:
    """入口：读环境 → 建/校正账号 → 经网关验证登录。"""
    parser = argparse.ArgumentParser(description="QA 管理员账号供给（幂等，仅本地/联调环境）")
    parser.add_argument("--rotate", action="store_true", help="强制重设口令（默认仅在哈希不一致时重设）")
    parser.add_argument("--dry-run", action="store_true", help="只打印将要执行的动作，不写库")
    parser.add_argument("--username", default="", help="覆盖 .env 的 QA_ADMIN_USER（临时账号校验用）")
    parser.add_argument("--role", default="", help="覆盖角色编码（默认 super_admin）")
    args = parser.parse_args()
    if args.username:
        # 显式参数优先于 QA_USERNAME 覆盖链，避免测试临时账号时改环境变量
        os.environ["QA_USERNAME"] = args.username
    if args.role:
        os.environ["QA_ADMIN_ROLE"] = args.role

    pymysql, bcrypt = need_modules()
    env = qa_credentials.load_env()

    try:
        conn = pymysql.connect(**db_config(env))
    except Exception as exc:  # noqa: BLE001 - 连接失败的形态很多，统一给出可读信息
        return fail(f"连接 MySQL 失败：{type(exc).__name__}: {exc}")

    try:
        ctx = resolve_context(conn.cursor(), env)
        print(
            f"目标：{ctx['username']} / 角色 {ctx['role_code']}(id={ctx['role_id']})"
            f" / 租户 {ctx['tenant_id']}"
        )
        try:
            actions = ensure_account(conn, ctx, bcrypt, rotate=args.rotate, dry_run=args.dry_run)
        except pymysql.err.IntegrityError as exc:
            # 唯一键冲突多半是 id 段被占：显式回滚并指出撞了哪一列，不抛裸栈
            conn.rollback()
            return fail(f"写库唯一键冲突：{exc}（QA id 段 {USER_ID_BASE} 起，检查是否有并行建的 QA 账号）")
        if args.dry_run:
            conn.rollback()
            print(f"[DRY-RUN] 将执行 {len(actions)} 个动作（未提交）：")
            for item in actions:
                print(f"  - {item}")
            return 0
        conn.commit()
    finally:
        conn.close()

    if actions:
        print(f"[OK] 已执行 {len(actions)} 个动作：")
        for item in actions:
            print(f"  - {item}")
    else:
        print("[OK] 账号已就绪，无需变更（幂等）")

    base = os.environ.get("BW_BASE", "http://127.0.0.1:8080")
    status, payload = qa_credentials.verify_login(base, ctx["username"], ctx["password"])
    if status == 0:
        print(f"[WARN] 已写入，但无法经网关验证（{base} 不可达）：{payload.get('message')}")
        return 2
    token = ((payload.get("data") or {}).get("accessToken")) or ""
    if status != 200 or not token:
        print(qa_credentials.login_failure_hint(status, payload, ctx["username"]), file=sys.stderr)
        return 1
    print(f"[PASS] 网关登录验证通过：{base}/auth/v1/login（token {len(token)} 字符）")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

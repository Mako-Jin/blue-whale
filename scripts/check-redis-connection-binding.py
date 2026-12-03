#!/usr/bin/env python3
"""容器内 Redis 连接绑定门禁。

背景：``check-compose-internal-urls.py`` 只判 ``http://127.0.0.1`` 这类内部地址，
Redis 的 ``spring.data.redis.host`` 默认值不在它的正则范围里——而这是同一族故障：
容器里 ``127.0.0.1:6379`` 指向容器自身，Redisson 拿不到锁、RedisTemplate 写不进缓存。

两条路径会踩到：

1. 服务 yml 声明了 ``host: ${REDIS_HOST:127.0.0.1}``，但 compose 该服务块没注入 ``REDIS_HOST``
   → 占位符回落到本机。这类「配了等于没配」比漏配更难发现。
2. 服务 yml 压根没有 ``spring.data.redis``（如 ``whale-ops-audit`` 只用 ``@DistributedLock``），
   Redisson 自动配置默认连 ``localhost:6379``；此时 compose 必须整条注入
   ``SPRING_DATA_REDIS_HOST``（标准变量名走 relaxed binding，才盖得住 yml 的缺省）。

判定范围只收「真的会连 Redis 的服务」：源码里出现 ``@DistributedLock(...)`` 调用、
``RedissonClient`` / ``RedisTemplate`` / ``StringRedisTemplate`` / ``ReactiveRedisTemplate``。
共享库（``whale-common`` / ``whale-sdk``）与注解定义本身不计——它们是能力提供方，
不是使用方；按使用方判定才不会把 30 多个不碰 Redis 的服务全判成缺配。

映射方式沿用 URL 门禁：yml 的 ``port: ${SERVER_PORT:NNNN}`` → compose 服务块的 ``SERVER_PORT``，
不靠目录名猜（``whale-ops-audit`` 与 ``audit`` 就是两套命名）。

覆盖值按 ``deploy/backend/.env`` 展开后再判定：compose 写 ``${REDIS_HOST}`` 不等于运行时
不是本机——旧主机式 .env 常把 ``REDIS_HOST`` 留在 ``127.0.0.1``。

已知边界：``deploy/backend/docker-compose.verify.yml``（联调临时第二副本）不在判定范围，
与 URL 门禁保持一致。

用法：
    python scripts/check-redis-connection-binding.py            # 全量
    python scripts/check-redis-connection-binding.py --verbose  # 逐条打印 OK

退出码：0 通过；1 存在 FAIL（含「扫描对象为 0」，防止扫描逻辑失效后门禁恒绿）。
"""

from __future__ import annotations

import argparse
import importlib.util
import re
import sys
from pathlib import Path

# ---------------------------------------------------------------- 常量

#: 复用 URL 门禁的 compose 解析与 .env 展开，保证两套门禁口径一致
BASE_SCRIPT = "check-compose-internal-urls.py"

#: 后端源码根
BACKEND_DIR = "whale-backend"

#: 服务分组目录：其下一级就是「一个服务」
SERVICE_ROOT_PARTS = {"whale-apps", "whale-services", "whale-ops"}

#: 能力提供方：共享库里的自动配置/注解定义不算使用方
SHARED_DIRS = {"whale-common", "whale-sdk"}

#: 构建产物与测试资源不参与判定
SKIP_DIRS = {"target", "node_modules", ".git", "test"}

#: 「会连 Redis」的源码特征。``@DistributedLock`` 只认带括号的调用形态，
#: 注解定义（``public @interface DistributedLock``）由 SHARED_DIRS 排除。
REDIS_USAGE_RE = re.compile(
    r"@DistributedLock\s*\(|RedissonClient|ReactiveStringRedisTemplate|"
    r"ReactiveRedisTemplate|StringRedisTemplate|RedisTemplate\s*<")

#: ``server.port: ${SERVER_PORT:NNNN}``
SERVER_PORT_RE = re.compile(r"port:\s*\$\{SERVER_PORT:(\d+)\}")

#: 占位符 ``${VAR:default}`` / ``${VAR}``
PLACEHOLDER_ONLY_RE = re.compile(r"\$\{([A-Z0-9_]+)(?::[^}]*)?\}")

#: 本机地址：命中即视为「容器内打自己」
LOCAL_HOSTS = {"127.0.0.1", "localhost", "::1", "0.0.0.0"}


class Finding:
    """一条 FAIL 记录。"""

    def __init__(self, message: str) -> None:
        self.message = message


def load_base(repo_root: Path):
    """按路径加载 URL 门禁脚本，复用其 compose 解析与 .env 展开。

    :param repo_root: 仓库根
    :return: 已加载的模块对象
    """
    path = repo_root / "scripts" / BASE_SCRIPT
    spec = importlib.util.spec_from_file_location("bw_compose_urls", path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"无法加载 {path}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def extract_redis_host(text: str) -> tuple[bool, str | None, int]:
    """从 application.yml 里取 ``spring.data.redis.host`` 的原始值。

    :param text: yml 文本
    :return: ``(是否声明了 redis 块, host 原始值或 None, 行号)``
    """
    lines = text.splitlines()
    for index, line in enumerate(lines):
        if line.lstrip().startswith("#"):
            continue
        data_match = re.match(r"^(\s+)data:\s*$", line)
        if not data_match:
            continue
        data_indent = len(data_match.group(1))
        for cursor in range(index + 1, len(lines)):
            current = lines[cursor]
            if not current.strip() or current.strip().startswith("#"):
                continue
            indent = len(current) - len(current.lstrip())
            if indent <= data_indent:
                break
            if not re.match(r"^\s+redis:\s*$", current):
                continue
            redis_indent = indent
            for sub_cursor in range(cursor + 1, len(lines)):
                sub = lines[sub_cursor]
                if not sub.strip() or sub.strip().startswith("#"):
                    continue
                sub_indent = len(sub) - len(sub.lstrip())
                if sub_indent <= redis_indent:
                    break
                host_match = re.match(r"^\s+host:\s*(.+)$", sub)
                if host_match:
                    value = host_match.group(1).strip().strip('"').strip("'")
                    return True, value, sub_cursor + 1
            return True, None, cursor + 1
    return False, None, 0


def is_local(value: str) -> bool:
    """判断主机值是否指向本机。

    :param value: 展开后的主机值
    :return: 是本机返回 True
    """
    cleaned = value.strip().strip('"').strip("'")
    if cleaned in LOCAL_HOSTS:
        return True
    return cleaned.startswith("127.")


def scan_services(repo_root: Path) -> dict[str, dict]:
    """扫描「会连 Redis」的服务及其 yml 声明。

    :param repo_root: 仓库根
    :return: ``{服务目录相对路径: {"usages": set, "port": str|None, "yml": Path,
             "declared": bool, "host": str|None, "line": int}}``
    """
    backend = repo_root / BACKEND_DIR
    base = load_base(repo_root)
    result: dict[str, dict] = {}
    for java in backend.rglob("*.java"):
        parts = set(java.relative_to(repo_root).parts)
        if parts & SKIP_DIRS:
            continue
        relative_parts = java.relative_to(repo_root).parts
        # 共享库是能力提供方（注解、自动配置），不按使用方判定
        if any(part in SHARED_DIRS for part in relative_parts):
            continue
        source = base.strip_java_comments(java.read_text(encoding="utf-8", errors="replace"))
        usages = set(REDIS_USAGE_RE.findall(source))
        if not usages:
            continue
        service_root = service_dir(repo_root, java)
        if service_root is None:
            continue
        key = str(service_root.relative_to(repo_root)).replace("\\", "/")
        entry = result.setdefault(key, {
            "usages": set(), "port": None, "yml": None,
            "declared": False, "host": None, "line": 0,
        })
        entry["usages"] |= {u.strip() for u in usages if u.strip()}

    for key, entry in result.items():
        service_path = repo_root / key
        yml = service_path / "src" / "main" / "resources" / "application.yml"
        if not yml.is_file():
            candidates = sorted(
                p for p in service_path.rglob("application.yml")
                if not (set(p.relative_to(repo_root).parts) & SKIP_DIRS))
            yml = candidates[0] if candidates else None
        if yml is None:
            continue
        text = yml.read_text(encoding="utf-8", errors="replace")
        port_match = SERVER_PORT_RE.search(text)
        entry["yml"] = yml
        entry["port"] = port_match.group(1) if port_match else None
        declared, host, line = extract_redis_host(text)
        entry["declared"] = declared
        entry["host"] = host
        entry["line"] = line
    return result


def service_dir(repo_root: Path, java: Path) -> Path | None:
    """从 Java 文件回溯所属服务目录（``whale-services/whale-agent`` 这一级）。

    :param repo_root: 仓库根
    :param java: Java 文件路径
    :return: 服务目录；不在服务分组下时返回 None
    """
    parts = java.relative_to(repo_root).parts
    if parts and parts[0] == BACKEND_DIR:
        parts = parts[1:]
    if len(parts) >= 2 and parts[0] in SERVICE_ROOT_PARTS:
        return repo_root / BACKEND_DIR / parts[0] / parts[1]
    return None


def find_compose_block(services: dict[str, dict], port: str | None) -> tuple[str, dict] | tuple[None, None]:
    """按 SERVER_PORT 找 compose 服务块。

    :param services: ``parse_compose`` 的结果
    :param port: yml 声明的端口
    :return: ``(服务块名, 服务块)``，找不到返回 ``(None, None)``
    """
    if not port:
        return None, None
    for name, block in services.items():
        if block.get("port") == port:
            return name, block
    return None, None


def check(repo_root: Path, verbose: bool) -> list[Finding]:
    """执行全量判定。

    :param repo_root: 仓库根
    :param verbose: 是否打印通过项
    :return: FAIL 列表
    """
    base = load_base(repo_root)
    services = base.parse_compose(repo_root)
    dotenv = base.load_dotenv(repo_root)
    # CI 无 .env 时 ${VAR} 展开为空串：这既不是「配对了」也不是「配成空值」，
    # 只能跳过值判定，输出里必须显式标注，避免被读成「值就是空」。
    unexpanded = "（未展开：无 .env，跳过值判定）" if not dotenv else ""
    entries = scan_services(repo_root)
    findings: list[Finding] = []
    matched = 0
    checked = 0
    for key, entry in sorted(entries.items()):
        yml = entry["yml"]
        if yml is None:
            continue
        block_name, block = find_compose_block(services, entry["port"])
        if block is None:
            # 未进编排（registry / config / monitor 这类本机服务不参与容器判定）
            if verbose:
                print(f"SKIP {key}：端口 {entry['port']} 无对应 compose 服务块")
            continue
        matched += 1
        checked += 1
        env = block["env"]
        usages = ", ".join(sorted(entry["usages"]))
        location = f"{yml.relative_to(repo_root).as_posix()}:{entry['line'] or '-'}"

        if not entry["declared"]:
            # 无 yml 声明：必须整条注入标准变量名
            if "SPRING_DATA_REDIS_HOST" not in env:
                findings.append(Finding(
                    f"{key}（{usages}）没有 spring.data.redis 配置，compose 服务块 "
                    f"`{block_name}` 也未注入 SPRING_DATA_REDIS_HOST → 容器内回落 localhost:6379"))
                continue
            resolved = base.resolve_value(env["SPRING_DATA_REDIS_HOST"], dotenv).strip().strip('"').strip("'")
            if is_local(resolved):
                findings.append(Finding(
                    f"{key} 的 `{block_name}` 注入 SPRING_DATA_REDIS_HOST={env['SPRING_DATA_REDIS_HOST']}"
                    f" 展开为 {resolved}，仍是本机 → 容器内打自己"))
                continue
            if verbose:
                shown = resolved or "<空>"
                print(f"OK   {key}：无 yml 声明，compose 以 SPRING_DATA_REDIS_HOST={shown} 整条覆盖"
                      f"{unexpanded if not resolved else ''}")
            continue

        host = entry["host"] or ""
        if "${" not in host:
            if is_local(host):
                findings.append(Finding(
                    f"{key} 的 {location} 把 spring.data.redis.host 写死为 {host}，"
                    f"compose 覆盖无从下手 → 必须改成 ${{REDIS_HOST:127.0.0.1}}"))
                continue
            if verbose:
                print(f"OK   {key}：host 写死为 {host}（非本机），无需覆盖")
            continue

        placeholder = PLACEHOLDER_ONLY_RE.search(host)
        var_name = placeholder.group(1) if placeholder else None
        candidates = [v for v in (var_name, "SPRING_DATA_REDIS_HOST") if v and v in env]
        if not candidates:
            findings.append(Finding(
                f"{key} 的 {location} 使用 {host}，但 `{block_name}` 既没注入 {var_name} "
                f"也没注入 SPRING_DATA_REDIS_HOST → 占位符回落本机"))
            continue
        resolved = base.resolve_value(env[candidates[0]], dotenv).strip().strip('"').strip("'")
        if is_local(resolved):
            findings.append(Finding(
                f"{key} 的 `{block_name}` 注入 {candidates[0]}={env[candidates[0]]} "
                f"展开为 {resolved}，仍是本机 → 配了等于没配"))
            continue
        if verbose:
            shown = resolved or "<空>"
            print(f"OK   {key}：{host} 由 `{block_name}` 的 {candidates[0]}={shown} 覆盖"
                  f"{unexpanded if not resolved else ''}")

    if checked == 0:
        findings.append(Finding(
            "扫描对象为 0：没有匹配到任何「使用 Redis 且在编排内」的服务，"
            "扫描逻辑或路径可能已失效（防止门禁恒绿）"))

    print(f"Redis 使用方 {len(entries)} 个服务，compose 命中 {matched} 个，校验项 {checked} 处")
    return findings


def main() -> int:
    """入口。

    :return: 进程退出码
    """
    parser = argparse.ArgumentParser(description="容器内 Redis 连接绑定门禁")
    parser.add_argument("--verbose", action="store_true", help="逐条打印通过项")
    args = parser.parse_args()
    repo_root = Path(__file__).resolve().parent.parent
    findings = check(repo_root, args.verbose)
    for finding in findings:
        print(f"FAIL {finding.message}")
    if findings:
        print(f"REDIS-BINDING-FAIL {len(findings)} 处")
        return 1
    print("PASS 所有使用 Redis 的服务均已在编排中覆盖为容器地址")
    return 0


if __name__ == "__main__":
    sys.exit(main())

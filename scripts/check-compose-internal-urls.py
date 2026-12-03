#!/usr/bin/env python3
"""容器编排内部地址覆盖门禁。

背景：后端各服务 ``application.yml`` 里的跨服务地址默认值写成 ``http://127.0.0.1:<port>``
（本地直接 ``mvn spring-boot:run`` 时可用）。一旦装进容器，``127.0.0.1`` 指的是**容器自身**，
调不通；而调用侧普遍做了降级处理——偏好解析 fail-open、归档推送记 WARN、概览回落空数据——
于是缺陷在外观上完全静默：服务健康、日志只有一行 WARN、前端只是「数据没了」。

2026-11-28 网关 ``lb://`` 事故即同族问题（拉取失败按「保留上一份快照」降级，冒烟 11 项
白名单被误拦却毫无报错）。因此把「模块声明的内部地址」与「compose 里该服务的 environment」
做机械对齐：**只要 yml 给了本机默认值，就必须在对应服务块里显式覆盖成容器名**。

映射方式：yml 的 ``port: ${SERVER_PORT:NNNN}`` → compose 服务块的 ``SERVER_PORT``。
不用目录名猜，避免 ``whale-ops-audit`` 与 ``audit`` 这类命名漂移。

覆盖值要按 ``deploy/backend/.env`` 展开后再判定：compose 里写 ``${REDIS_HOST}`` 并不等于
运行时拿到的不是本机——旧主机式开发环境的 .env 常把 ``REDIS_HOST`` 留在 ``127.0.0.1`` /
``localhost``，一进容器就是「所有 Redis 客户端连自己」。CI 没有 .env 时跳过展开（不影响判定）。

四类判定：
1. yml 占位符默认值是本机 → 所属服务块必须声明同名变量；
2. 服务块的覆盖值本身展开后仍是本机 → FAIL（配了等于没配，比漏配更难发现）；
3. ``@ConfigurationProperties`` 字段默认值是本机、yml 却没镜像出同名键 → FAIL。
   第 3 类是本脚本 2026-11-28 补的：yml 里根本没这个变量时，compose 覆盖无从下手，门禁也看不见，
   实际已静默坏了两个功能（auth 用户导出上传、agent 档案密级查询）。
   边界：``@Value("${key:本机地址}")`` 的默认值不在第 3 类扫描范围（全仓仅 im 的
   ``whale.im.agent.base-url`` 一处，该 key 已在 yml 声明并被 compose 覆盖）。
4. 注入的变量名有没有人接收 → FAIL。变量名拼错（``WHALE_FILE_URL`` 而属性是
   ``whale.forum.file-base-url``）时 compose 照样干净启动，只有跑到那条链路才失败；
   2026-11-28 实测 forum 申诉材料的文件归属校验因此在容器内恒失败。
   接收方按四种来源认：yml 占位符、Java 里的 ``${prop}``、``@ConfigurationProperties``
   的 prefix+字段（relaxed binding）、代码里硬编码的环境变量名。
   判定范围是「一个服务目录」（auth 的 starter/infrastructure 合看）+ ``whale-common``/
   ``whale-sdk`` 共享库；标准 Spring/运维变量（``SPRING_*`` 等）不参与判定。

豁免（``scripts/compose-internal-url-exceptions.txt``）：只放**不是容器间调用**的项——
对外可见 URL（OAuth issuer / 前端回调 / CORS 白名单）与本地未部署的可观测端点。
白名单只减不增：新增豁免必须在评审里说明为什么它不是内部调用。

用法：
    python scripts/check-compose-internal-urls.py            # 全量
    python scripts/check-compose-internal-urls.py --verbose  # 逐条打印 OK

退出码：0 通过；1 存在 FAIL（含「扫描对象为 0」，防止扫描逻辑失效后门禁恒绿）。
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

# ---------------------------------------------------------------- 常量

#: 容器编排文件（相对仓库根）。verify 是联调用的第二副本（crm-verify / oa-verify，
#: 端口与常态一致、不注册 Nacos），同样会跑容器，漏配照样静默失效，故一并纳入。
#: 此前它被列为「起之前手工核对」的盲区，2026-12-03 收口。
COMPOSE_FILES = (
    "deploy/backend/docker-compose.services.yml",
    "deploy/backend/docker-compose.verify.yml",
)

#: 后端源码根
BACKEND_DIR = "whale-backend"

#: 豁免清单
EXCEPTIONS_FILE = "scripts/compose-internal-url-exceptions.txt"

#: 编排用的 .env（本机才有，不入库）。存在时用它展开 `${VAR}` 再判定——
#: 「compose 里写的是 ${REDIS_HOST}」不等于「运行时拿到的不是 127.0.0.1」。
ENV_FILE = "deploy/backend/.env"

#: 需要排掉的目录名（构建产物与测试资源不参与判定）
SKIP_DIRS = {"target", "node_modules", ".git", "test"}

#: 「内部地址」的判定：占位符默认值指向本机
LOCAL_DEFAULT_RE = re.compile(r"^https?://(127\.0\.0\.1|localhost)(:\d+)?(/|$)")

#: 占位符 ``${VAR:default}``
PLACEHOLDER_RE = re.compile(r"\$\{([A-Z0-9_]+):\s*([^}]*)\}")

#: 展开用的占位符：``${VAR}`` 与 ``${VAR:-默认}`` 都收
RESOLVE_RE = re.compile(r"\$\{([A-Z0-9_]+)(?::-)?([^}]*)\}")

#: 服务器端口声明
SERVER_PORT_RE = re.compile(r"port:\s*\$\{SERVER_PORT:(\d+)\}")

#: 服务块（两个空格缩进）
SERVICE_RE = re.compile(r"^  ([a-z][a-z0-9-]*):\s*$")

#: 顶层区块（零缩进）
SECTION_RE = re.compile(r"^([a-z][a-z-]*):\s*$")

#: 环境变量行（六个空格缩进）
ENV_RE = re.compile(r"^      ([A-Z][A-Z0-9_]+):\s*(.*)$")

#: 顶层区块（不是服务）
NON_SERVICE = {"volumes", "networks", "services"}

#: 覆盖值本身的检查：这些后缀的变量指向另一跳服务，值不该是本机
ENDPOINT_KEY_RE = re.compile(r"(URL|URI|ENDPOINT|ORIGINS|HOST)$")

#: 硬编码的 JDBC 本机地址（auth / audit / job 三处历史写法），必须靠标准变量整条覆盖
JDBC_LOCAL_RE = re.compile(r"jdbc:(?:mysql|mariadb|postgresql)://(?:127\.0\.0\.1|localhost)")

#: ``@ConfigurationProperties`` 类里的本机地址字段默认值（yml 没镜像出来时 compose 无从覆盖）
JAVA_DEFAULT_RE = re.compile(
    r'private\s+String\s+(\w+)\s*=\s*"(https?://(?:127\.0\.0\.1|localhost)[^"]*)"')

#: ``@ConfigurationProperties(prefix = "...")``
CONFIG_PREFIX_RE = re.compile(r'@ConfigurationProperties\s*\(\s*(?:prefix\s*=\s*)?"([^"]+)"')

#: 后端分组目录（用于从子模块回溯到「服务模块根」）
APP_ROOTS = {"whale-apps", "whale-services", "whale-ops", "whale-common", "whale-sdk"}

#: 服务分组目录：其下一级就是「一个服务」（auth 的多模块都在同一服务目录下）
SERVICE_ROOT_PARTS = {"whale-apps", "whale-services", "whale-ops"}

#: 共享库：其中的 ``@ConfigurationProperties`` 对全部服务生效（starter 注入的键）
SHARED_DIRS = ("whale-common", "whale-sdk")

#: 与业务配置无关的标准环境变量（Spring/运维/数据源），不参与「是否有人接收」判定
STANDARD_ENV_RE = re.compile(
    r"^(SPRING_|MANAGEMENT_|JAVA_|NACOS_|REDIS_|MYSQL_|RABBITMQ_|OTEL_|WHALE_FLYWAY_|"
    r"TZ$|PATH$|LANG$|PYTHON|SERVER_PORT$)")

#: 代码里硬编码的环境变量名（``System.getenv("WHALE_INTERNAL_TOKEN")`` 这类，
#: 既不经过 yml 占位符也不经过 relaxed binding，只能按字面量认）
ENV_LITERAL_RE = re.compile(r'"([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)"')

#: 属性字段声明（用于把 ``@ConfigurationProperties`` 的字段展开成环境变量名）
PROPERTY_FIELD_RE = re.compile(
    r"(?:private|protected|public)\s+(?!static)(?:final\s+)?[\w.<>\[\], ]+?\s+(\w+)\s*(?:=|;)")


class Finding:
    """一条 FAIL 记录。"""

    def __init__(self, message: str) -> None:
        self.message = message


def load_exceptions(repo_root: Path) -> set[str]:
    """读豁免清单。

    :param repo_root: 仓库根
    :return: 豁免的变量名集合（``#`` 起为注释，可写在行尾）
    """
    path = repo_root / EXCEPTIONS_FILE
    if not path.is_file():
        return set()
    names: set[str] = set()
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        # 行内注释只认「空白 + #」：代码侧豁免项形如 java:<模块>::<字段>，不能把 # 当注释起点
        line = re.split(r"\s+#", line)[0].strip()
        if line:
            names.add(line)
    return names


def load_dotenv(repo_root: Path) -> dict[str, str]:
    """读编排用的 .env（不存在返回空字典）。

    :param repo_root: 仓库根
    :return: ``{键: 值}``（``#`` 起为注释，去掉包裹引号）
    """
    path = repo_root / ENV_FILE
    if not path.is_file():
        return {}
    values: dict[str, str] = {}
    for raw in path.read_text(encoding="utf-8", errors="replace").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def resolve_value(value: str, dotenv: dict[str, str]) -> str:
    """按 .env 展开 ``${VAR}`` 与 ``${VAR:-默认}``。

    :param value: compose 里的原始值
    :param dotenv: .env 键值
    :return: 展开后的值（未定义的变量保留占位符原文）
    """
    current = value
    for _ in range(5):
        expanded = RESOLVE_RE.sub(
            lambda m: dotenv.get(m.group(1), m.group(2)), current)
        if expanded == current:
            break
        current = expanded
    return current


def parse_compose(repo_root: Path) -> dict[str, dict]:
    """解析 compose 的服务块（多份编排合并）。

    :param repo_root: 仓库根
    :return: ``{服务名: {"env": {键: 值}, "port": 端口或 None, "file": 来源文件}}``
    """
    services: dict[str, dict] = {}
    for compose_file in COMPOSE_FILES:
        text = (repo_root / compose_file).read_text(encoding="utf-8")
        current: str | None = None
        in_env = False
        in_services = False
        for line in text.splitlines():
            section = SECTION_RE.match(line)
            if section:
                # 顶层区块切换：只有 services: 段内的二级键才是服务
                in_services = section.group(1) == "services"
                current = None
                in_env = False
                continue
            if not in_services:
                continue
            match = SERVICE_RE.match(line)
            if match:
                name = match.group(1)
                if name in NON_SERVICE:
                    current = None
                    in_env = False
                    continue
                current = name
                services.setdefault(name, {"env": {}, "port": None, "file": compose_file})
                in_env = False
                continue
            if current is None:
                continue
            if re.match(r"^    environment:\s*$", line):
                in_env = True
                continue
            if re.match(r"^    [a-z_]+:", line):
                in_env = False
            if not in_env:
                continue
            env_match = ENV_RE.match(line)
            if not env_match:
                continue
            key, value = env_match.group(1), env_match.group(2).strip()
            services[current]["env"][key] = value
            if key == "SERVER_PORT":
                services[current]["port"] = value.strip('"').strip("'")
    return services


def scan_modules(repo_root: Path) -> list[dict]:
    """扫描后端模块的 application.yml。

    :param repo_root: 仓库根
    :return: ``[{"path","port","vars":[{"name","default","line"}],"jdbc":[行号]}]``
    """
    modules: list[dict] = []
    backend = repo_root / BACKEND_DIR
    for yml in backend.rglob("application.yml"):
        parts = set(yml.parts)
        if parts & SKIP_DIRS:
            continue
        text = yml.read_text(encoding="utf-8", errors="replace")
        port_match = SERVER_PORT_RE.search(text)
        port = port_match.group(1) if port_match else None
        variables = []
        for match in PLACEHOLDER_RE.finditer(text):
            name, default = match.group(1), match.group(2).strip()
            if not LOCAL_DEFAULT_RE.match(default):
                continue
            variables.append({
                "name": name,
                "default": default,
                "line": text[: match.start()].count("\n") + 1,
            })
        jdbc_lines = []
        for index, line in enumerate(text.splitlines(), start=1):
            if line.lstrip().startswith("#"):
                continue
            if JDBC_LOCAL_RE.search(line):
                jdbc_lines.append(index)
        if not variables and not jdbc_lines:
            continue
        modules.append({
            "path": str(yml.relative_to(repo_root)).replace("\\", "/"),
            "port": port,
            "vars": variables,
            "jdbc": jdbc_lines,
        })
    return modules


def kebab(name: str) -> str:
    """把 Java 字段名转成配置键名（``authBaseUrl`` → ``auth-base-url``）。

    :param name: 字段名
    :return: kebab-case 键名
    """
    return re.sub(r"([a-z0-9])([A-Z])", r"\1-\2", name).lower()


def strip_java_comments(source: str) -> str:
    """把 Java 注释替换成等长空白（保留字符串字面量，保持字符位置）。

    :param source: 原始源码
    :return: 去注释后的源码
    """
    result: list[str] = []
    index = 0
    length = len(source)
    while index < length:
        char = source[index]
        if char in ('"', "'"):
            quote = char
            result.append(char)
            index += 1
            while index < length:
                result.append(source[index])
                if source[index] == "\\" and index + 1 < length:
                    result.append(source[index + 1])
                    index += 2
                    continue
                if source[index] == quote:
                    index += 1
                    break
                index += 1
            continue
        if char == "/" and index + 1 < length and source[index + 1] == "/":
            while index < length and source[index] != "\n":
                result.append(" ")
                index += 1
            continue
        if char == "/" and index + 1 < length and source[index + 1] == "*":
            result.append("  ")
            index += 2
            while index + 1 < length and not (source[index] == "*" and source[index + 1] == "/"):
                result.append("\n" if source[index] == "\n" else " ")
                index += 1
            result.append("  ")
            index += 2
            continue
        result.append(char)
        index += 1
    return "".join(result)


#: 类声明（取到紧随的 ``{``）
CLASS_DECL_RE = re.compile(r"\b(?:class|record)\s+(\w+)[^{;]*\{")


def class_scopes(source: str) -> list[tuple[int, int, str]]:
    """解析类声明的作用域区间，用于还原嵌套类的配置键层级。

    :param source: 已去注释的源码
    :return: ``[(类名起点, 类体结束点, 类名)]``
    """
    closing: dict[int, int] = {}
    stack: list[int] = []
    for index, char in enumerate(source):
        if char == "{":
            stack.append(index)
        elif char == "}" and stack:
            closing[stack.pop()] = index
    scopes: list[tuple[int, int, str]] = []
    for match in CLASS_DECL_RE.finditer(source):
        brace = match.end() - 1
        if brace in closing:
            scopes.append((match.start(), closing[brace], match.group(1)))
    return scopes


#: 字段/属性声明，用于回溯「哪个类引用了这个类型」
FIELD_DECL_RE = re.compile(
    r"(?:private|protected|public)\s+(?:static\s+|final\s+)*([A-Z]\w*)\s+(\w+)\s*(?:=|;)")


def config_key_path(cleaned: str, scopes: list[tuple[int, int, str]],
                    position: int, prefix: str, field: str) -> tuple[str, ...]:
    """推导某个字段的完整配置键。

    不能只看「字段被哪个类包着」：``AgentProperties.Langchain`` 这个类的**声明**与
    ``Qa`` 平级，但它是被 ``Qa`` 的 ``private Langchain langchain`` 引用的，真正的键是
    ``whale.agent.qa.langchain.base-url``。所以要顺着「谁声明了这个类型的字段」逐级回溯，
    每上一级就把那个字段名作为一个键段。

    :param cleaned: 已去注释的源码
    :param scopes: 类作用域
    :param position: 字段在源码中的位置
    :param prefix: ``@ConfigurationProperties`` 前缀
    :param field: 字段名
    :return: 完整键路径
    """
    segments = [kebab(field)]
    enclosing = [name for start, end, name in sorted(scopes) if start < position < end]
    current = enclosing[-1] if enclosing else None
    guard = 0
    while current and guard < 8:
        guard += 1
        host, holder_field = None, None
        for match in FIELD_DECL_RE.finditer(cleaned):
            if match.group(1) != current:
                continue
            holders = [name for start, end, name in sorted(scopes) if start < match.start() < end]
            host, holder_field = (holders[-1] if holders else None), match.group(2)
            break
        if not holder_field:
            break
        segments.insert(0, kebab(holder_field))
        current = host
    return tuple(seg for seg in prefix.split(".") if seg) + tuple(segments)


def yaml_key_paths(text: str) -> set[tuple[str, ...]]:
    """把 yml 文本解析成「键路径」集合，用于判断某个键是否落在正确前缀下。

    只按缩进栈取键名，不解释值、不处理锚点与多文档——本门禁只关心
    「``whale.agent.archive-url`` 这个完整键是否存在」，而不是值是什么。

    :param text: yml 文本（可含多份拼接）
    :return: 键路径元组集合；扁平写法 ``a.b.c:`` 会被展开成 ``("a","b","c")``
    """
    raw_paths: list[tuple[str, ...]] = []
    stack: list[tuple[int, str]] = []
    for line in text.splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        if line.lstrip().startswith("- "):
            continue
        match = re.match(r"\s*([A-Za-z0-9_.\-]+)\s*:", line)
        if not match:
            continue
        indent = len(line) - len(line.lstrip())
        while stack and stack[-1][0] >= indent:
            stack.pop()
        stack.append((indent, match.group(1)))
        raw_paths.append(tuple(key for _, key in stack))

    paths: set[tuple[str, ...]] = set()
    for parts in raw_paths:
        expanded: list[tuple[str, ...]] = [()]
        for part in parts:
            segments = [seg for seg in part.split(".") if seg]
            expanded = [head + (seg,) for head in expanded for seg in segments]
        paths.update(expanded)
    return paths


def scan_java_defaults(repo_root: Path) -> list[dict]:
    """扫描 ``@ConfigurationProperties`` 里带本机地址默认值的字段。

    这类默认值不在 yml 里，门禁（以及 compose 覆盖）都看不见：字段没被 yml 镜像时，
    容器内就是「指向服务自身」，而代码里通常是 fail-open / 返回 null / 记 WARN。
    2026-11-28 实测两例：auth 用户导出上传（`whale.auth.export.file-service-url`）、
    agent 档案密级查询（`whale.agent.knowledge.archive-url`）。

    「已声明」必须按**完整键路径**判定：只看 ``^\\s*key:`` 会让别的配置块下同名键
    （例如两个属性类都有一个 ``url``）把未声明的字段洗成已声明。

    :param repo_root: 仓库根
    :return: ``[{"module","field","default","file","line","declared"}]``
    """
    yml_cache: dict[str, set[tuple[str, ...]]] = {}
    records: list[dict] = []
    for java in (repo_root / BACKEND_DIR).rglob("*.java"):
        parts = set(java.parts)
        if parts & SKIP_DIRS:
            continue
        text = java.read_text(encoding="utf-8", errors="replace")
        if "@ConfigurationProperties" not in text:
            continue
        module = module_root(repo_root, java)
        if module not in yml_cache:
            collected = []
            module_dir = repo_root / module
            if module_dir.is_dir():
                for yml in module_dir.rglob("application*.yml"):
                    if set(yml.parts) & SKIP_DIRS:
                        continue
                    collected.append(yml.read_text(encoding="utf-8", errors="replace"))
            yml_cache[module] = yaml_key_paths("\n".join(collected))
        yml_paths = yml_cache[module]
        cleaned = strip_java_comments(text)
        scopes = class_scopes(cleaned)
        for match in JAVA_DEFAULT_RE.finditer(text):
            field, default = match.group(1), match.group(2)
            key = kebab(field)
            before = text[: match.start()]
            prefixes = list(CONFIG_PREFIX_RE.finditer(before))
            prefix = prefixes[-1].group(1) if prefixes else ""
            target = config_key_path(cleaned, scopes, match.start(), prefix, field)
            records.append({
                "module": module,
                "field": field,
                "default": default,
                "file": str(java.relative_to(repo_root)).replace("\\", "/"),
                "line": text[: match.start()].count("\n") + 1,
                "prefix": prefix,
                "key": ".".join(target),
                "declared": target in yml_paths,
            })
    return records


def module_root(repo_root: Path, java: Path) -> str:
    """从 Java 文件回溯所属服务模块根（``whale-services/whale-agent`` 这一级）。

    :param repo_root: 仓库根
    :param java: Java 文件路径
    :return: 相对仓库根的模块路径
    """
    parts = java.relative_to(repo_root).parts
    if parts and parts[0] == BACKEND_DIR:
        parts = parts[1:]
    if len(parts) >= 2 and parts[0] in APP_ROOTS:
        return f"{BACKEND_DIR}/{parts[0]}/{parts[1]}"
    return f"{BACKEND_DIR}/{'/'.join(parts[:2])}"


def service_dir(repo_root: Path, yml: Path) -> Path | None:
    """把模块里的某个 yml 收敛到「所属服务目录」。

    auth 这类服务把配置拆在 starter / infrastructure 多个子模块里：属性类在
    infrastructure、yml 在 starter。只按最近的 pom 取模块，会让这种键被判「yml 未声明」。

    :param repo_root: 仓库根
    :param yml: 模块内的 yml
    :return: 服务目录；不在 ``whale-apps/whale-services/whale-ops`` 下时返回 ``None``
    """
    parts = yml.relative_to(repo_root).parts
    if parts and parts[0] == BACKEND_DIR:
        parts = parts[1:]
    if len(parts) >= 2 and parts[0] in SERVICE_ROOT_PARTS:
        return repo_root / BACKEND_DIR / parts[0] / parts[1]
    return None


def accepted_env_names(root_dir: Path) -> set[str]:
    """收集某个目录下「确实有配置项接收」的环境变量名。

    四种来源都要认，缺一种就会把正常配置误判成死变量：

    1. yml 占位符 ``${VAR:...}``；
    2. Java 里的 ``${whale.x.y}``（``@Value``、``@ConditionalOnProperty``）；
    3. ``@ConfigurationProperties`` 的 prefix + 字段（relaxed binding：compose 可以直接
       注入 ``WHALE_AGENT_KNOWLEDGE_ARCHIVE_URL`` 而不必在 yml 里写占位符）；
    4. 代码里直接写的环境变量名（``System.getenv("WHALE_INTERNAL_TOKEN")``）。

    :param root_dir: 服务目录或共享库目录
    :return: 环境变量名集合
    """
    names: set[str] = set()
    for path in list(root_dir.rglob("*.yml")) + list(root_dir.rglob("*.java")):
        if set(path.parts) & SKIP_DIRS:
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        names |= {match.group(1) for match in PLACEHOLDER_RE.finditer(text)}
        if path.suffix in (".yml", ".yaml"):
            continue
        for prop in re.findall(r"\$\{([A-Za-z0-9_.\-]+)", text):
            names.add(prop.replace(".", "_").replace("-", "_").upper())
        names |= set(ENV_LITERAL_RE.findall(text))
        prefix_match = CONFIG_PREFIX_RE.search(text)
        if not prefix_match:
            continue
        cleaned = strip_java_comments(text)
        scopes = class_scopes(cleaned)
        for field in PROPERTY_FIELD_RE.finditer(cleaned):
            path_key = config_key_path(cleaned, scopes, field.start(),
                                       prefix_match.group(1), field.group(1))
            names.add("_".join(path_key).replace(".", "_").replace("-", "_").upper())
    return names


def check_compose_env_names(repo_root: Path, services: dict[str, dict],
                            modules: list[dict], exceptions: set[str]) -> tuple[int, list[Finding]]:
    """核对 compose 注入的每个业务变量都有配置项接收。

    为什么需要这一类：变量名写错（``WHALE_FILE_URL`` 而属性其实是
    ``whale.forum.file-base-url``）时 compose 照样干净启动，只有运行到那条链路才失败。
    2026-11-28 实测：forum 申诉材料的文件归属校验因此恒失败（容器里 DNS 解析
    ``whale-file`` 不成立），而 yml / compose 都看不出问题；crm 与 oa-verify 也有过同款。

    :param repo_root: 仓库根
    :param services: 服务块
    :param modules: yml 模块
    :param exceptions: 豁免清单
    :return: (校验变量数, FAIL 列表)
    """
    findings: list[Finding] = []
    by_port: dict[str, list[str]] = {}
    for name, info in services.items():
        if info["port"]:
            by_port.setdefault(info["port"], []).append(name)

    shared: set[str] = set()
    for name in SHARED_DIRS:
        directory = repo_root / BACKEND_DIR / name
        if directory.is_dir():
            shared |= accepted_env_names(directory)

    cache: dict[Path, set[str]] = {}
    checked = 0
    for module in modules:
        targets = by_port.get(module["port"] or "", [])
        if not targets:
            continue
        directory = service_dir(repo_root, repo_root / module["path"])
        if directory is None or not directory.is_dir():
            continue
        if directory not in cache:
            cache[directory] = accepted_env_names(directory) | shared
        accepted = cache[directory]
        for service in targets:
            for key in services[service]["env"]:
                checked += 1
                if key in accepted or key in exceptions or STANDARD_ENV_RE.match(key):
                    continue
                findings.append(Finding(
                    f"[{service}] 注入了变量 {key}，但 {directory.name} 里没有任何配置项接收它"
                    f"（yml 占位符 / @ConfigurationProperties 键 / @Value / 代码里的环境变量名）"
                    f"→ 死变量或拼错名，配了也不生效"))
    if checked == 0:
        findings.append(Finding(
            "未校验到任何 compose 环境变量（模块与服务块的 SERVER_PORT 配对失效），"
            "「变量名是否有人接收」这一类判定没有对象——门禁不允许零对象通过"))
    return checked, findings


def check(repo_root: Path, verbose: bool) -> list[Finding]:
    """执行对齐核对。

    :param repo_root: 仓库根
    :param verbose: 是否逐条打印 OK
    :return: FAIL 列表
    """
    findings: list[Finding] = []
    exceptions = load_exceptions(repo_root)
    dotenv = load_dotenv(repo_root)
    services = parse_compose(repo_root)
    modules = scan_modules(repo_root)

    by_port: dict[str, list[str]] = {}
    for name, info in services.items():
        if info["port"]:
            by_port.setdefault(info["port"], []).append(name)

    # 1) 覆盖值自身不能是本机地址：否则「配了等于没配」，且更难看穿。
    #    值里常写 ${REDIS_HOST} 之类的间接引用，所以先按 .env 展开再判——
    #    「compose 写了变量」不等于「运行时拿到的不是 127.0.0.1」。
    for name, info in services.items():
        for key, value in info["env"].items():
            if not ENDPOINT_KEY_RE.search(key) or key in exceptions:
                continue
            resolved = resolve_value(value, dotenv)
            if re.search(r"(?:^|//)(127\.0\.0\.1|localhost)", resolved):
                origin = "" if resolved == value else f"（展开自 {value}）"
                findings.append(Finding(
                    f"[{name}] 覆盖值本身指向本机：{key} = {resolved}{origin}"
                    f"（容器内 127.0.0.1 指自身，等于没覆盖）"))

    checked = 0
    skipped = 0
    for module in modules:
        ports = by_port.get(module["port"] or "", [])
        for var in module["vars"]:
            if var["name"] in exceptions:
                skipped += 1
                continue
            if not ports:
                findings.append(Finding(
                    f"{module['path']}:{var['line']} 无法定位所属服务——"
                    f"yml 的 SERVER_PORT 为 {module['port'] or '未声明'}，"
                    f"compose 里没有匹配的服务块（{var['name']}）"))
                continue
            checked += 1
            missing = [svc for svc in ports if var["name"] not in services[svc]["env"]]
            if missing:
                findings.append(Finding(
                    f"[{','.join(missing)}] 未覆盖 {var['name']}"
                    f"（默认 {var['default']}）← {module['path']}:{var['line']}"))
            elif verbose:
                print(f"OK   [{','.join(ports)}] {var['name']}")

        # 2) 硬编码 JDBC 本机地址：只能靠标准变量整条覆盖，占位符机制救不了
        for line_no in module["jdbc"]:
            if not ports:
                findings.append(Finding(
                    f"{module['path']}:{line_no} 硬编码 JDBC 本机地址，且无法定位所属服务"
                    f"（SERVER_PORT 为 {module['port'] or '未声明'}）"))
                continue
            checked += 1
            missing = [svc for svc in ports
                       if "SPRING_DATASOURCE_URL" not in services[svc]["env"]]
            if missing:
                findings.append(Finding(
                    f"[{','.join(missing)}] 未覆盖 SPRING_DATASOURCE_URL"
                    f"（yml 硬编码 jdbc://127.0.0.1）← {module['path']}:{line_no}"))
            elif verbose:
                print(f"OK   [{','.join(ports)}] SPRING_DATASOURCE_URL")

    if checked == 0:
        findings.append(Finding(
            f"未扫描到任何待校验的内部地址（yml={len(modules)}），"
            f"扫描逻辑可能失效——门禁不允许在零对象上通过"))

    # 3) 代码里的默认值：@ConfigurationProperties 字段带本机地址、yml 却没镜像出同名键时，
    #    compose 既无从覆盖、本门禁也无从发现（yml 里根本没有这个变量）。
    java_defaults = scan_java_defaults(repo_root)
    if not java_defaults:
        # 第 3 类判定读的是 Java 字段初值；扫出 0 条说明扫描逻辑或目录结构已变，
        # 此时「未声明 0 条」是假绿，必须拦住。
        findings.append(Finding(
            "未扫描到任何 @ConfigurationProperties 本机地址默认值，"
            "第 3 类判定失效（JAVA_DEFAULT_RE / BACKEND_DIR 需核对）"))
    undeclared = [r for r in java_defaults if not r["declared"]]
    for record in undeclared:
        token = f"java:{record['module']}::{record['field']}"
        if token in exceptions:
            continue
        findings.append(Finding(
            f"代码默认值未在 yml 声明：{record['field']} = {record['default']}"
            f" ← {record['file']}:{record['line']}"
            f"（compose 无法覆盖；请在 yml 里写成 ${{VAR:默认值}} 并补容器名）"))
        continue
    if verbose:
        for record in java_defaults:
            if record["declared"]:
                print(f"OK   [java] {record['field']} 已在 yml 声明")

    # 4) 变量名写对了吗：注入的每个业务变量都必须有配置项接收，否则是死变量/拼错名。
    env_checked, env_findings = check_compose_env_names(
        repo_root, services, modules, exceptions)
    findings.extend(env_findings)

    print(f"服务块 {len(services)} 个，模块 {len(modules)} 个，"
          f"校验项 {checked} 处，代码默认值 {len(java_defaults)} 处"
          f"（yml 未声明 {len(undeclared)}），环境变量 {env_checked} 个，豁免 {skipped} 处")
    return findings


def main() -> int:
    """入口。

    :return: 进程退出码
    """
    parser = argparse.ArgumentParser(description="容器编排内部地址覆盖门禁")
    parser.add_argument("--verbose", action="store_true", help="逐条打印通过项")
    args = parser.parse_args()

    repo_root = Path(__file__).resolve().parent.parent
    findings = check(repo_root, args.verbose)
    if findings:
        for finding in findings:
            print(f"FAIL {finding.message}")
        print(f"\n共 {len(findings)} 处 FAIL：容器内 127.0.0.1 指向服务自身，"
              f"调用会静默降级或直接失败。修法二选一——"
              f"① 在所属 compose 服务块的 environment 里注入容器名；"
              f"② 代码里的默认值改为在 yml 写 ${{VAR:默认值}}，再由 compose 注入容器名")
        return 1
    print("PASS 所有内部地址均已在所属服务块中覆盖")
    return 0


if __name__ == "__main__":
    sys.exit(main())

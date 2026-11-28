"""YAML 重复键门禁：同一个映射里出现两次同名键，服务**启动即失败**。

为什么需要它：Spring Boot 的 YAML 加载器把重复键当致命错误（`found duplicate key forum`），
但这条错误只在**服务启动**时出现——编译、Checkstyle、单测、其余门禁全绿。
2026-11-28 实测：给 forum 补 `whale.forum.file-base-url` 时另起了一个 `whale.forum` 块，
而真正的键块在文件后半段，结果 `mvn package` 通过、镜像构建通过，容器一启动就
`Application run failed: found duplicate key forum`，重启循环。

口径：
- 只判「同一映射内的重复键」。YAML 1.1 的合并键 `<<` 允许多次出现，不算重复；
- 序列（`- item`）里每项的键属于**各自的映射**，重复不算冲突（这是最常见的误报来源）；
- 块标量（`|` / `>`）的内容整段跳过，里面写什么都不参与判定；
- 用标准库手写解析器：CI 不装 PyYAML，加依赖会让全民门禁在干净 runner 上直接红。

用法：
    python scripts/check-yaml-duplicate-keys.py            # 全仓
    python scripts/check-yaml-duplicate-keys.py --paths whale-backend deploy

退出码：0 = 无重复键；1 = 有重复键或扫描对象为 0（零对象守卫）。
"""
from __future__ import annotations

import argparse
import io
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_PATHS = ("whale-backend", "deploy", "infrastructure", "scripts", ".github")
SKIP_DIRS = {"target", "node_modules", ".git", "dist", "build", ".workbuddy"}

# `key:` / `"key":` / `'key':`，冒号后必须是空白或行尾，避免把 `a:b` 这类值当键
KEY_RE = re.compile(r"""^(?P<key>"[^"]*"|'[^']*'|[^:#\s][^:#]*?)\s*:(?:\s|$)""")
BLOCK_SCALAR_RE = re.compile(r"[|>][+-]?\d*\s*$")


def strip_comment(line: str) -> str:
    """去掉行尾注释：引号内的 `#` 不算注释。"""
    quote = None
    for index, char in enumerate(line):
        if quote:
            if char == quote:
                quote = None
        elif char in "\"'":
            quote = char
        elif char == "#" and (index == 0 or line[index - 1].isspace()):
            return line[:index]
    return line


def unquote(key: str) -> str:
    key = key.strip()
    if len(key) >= 2 and key[0] == key[-1] and key[0] in "\"'":
        return key[1:-1]
    return key


def check_file(path: str) -> list[tuple[str, int, int]]:
    """返回 [(键路径, 首次行号, 重复行号)]。"""
    duplicates: list[tuple[str, int, int]] = []
    # 栈元素：{"indent": int, "path": str, "keys": {key: line}}
    # 序列项单独占一帧，帧缩进取「短横线缩进 + 1」，这样同项内的兄弟键（缩进为短横线 + 2）
    # 会留在该帧里，而下一条短横线（缩进为短横线本身）会把上一项的帧弹掉。
    stack = [{"indent": -1, "path": "", "keys": {}}]
    block_indent = None  # 块标量正文的缩进基准；None 表示当前不在块标量里

    with io.open(path, encoding="utf-8", errors="replace") as handle:
        for lineno, raw in enumerate(handle, 1):
            line = raw.rstrip("\r\n")
            stripped = line.strip()
            if not stripped:
                continue
            dash_indent = len(line) - len(line.lstrip(" "))

            if block_indent is not None:
                if dash_indent > block_indent:
                    continue
                block_indent = None

            # `---` / `...` 是多文档分隔符：每个文档是独立的映射树，键可以重新出现
            if stripped in ("---", "..."):
                stack = [{"indent": -1, "path": "", "keys": {}}]
                continue

            content = strip_comment(stripped)
            if not content.strip():
                continue

            is_seq_item = content.startswith("- ")
            if is_seq_item:
                content = content[1:].lstrip()
                # 项内键的真实缩进（短横线 + 空格）
                indent = dash_indent + (len(stripped) - len(content))
            else:
                indent = dash_indent

            match = KEY_RE.match(content)
            if not match:
                continue
            key = unquote(match.group("key"))

            if is_seq_item:
                while len(stack) > 1 and stack[-1]["indent"] >= dash_indent + 1:
                    stack.pop()
                stack.append({"indent": dash_indent + 1, "path": stack[-1]["path"], "keys": {}})
            else:
                while len(stack) > 1 and indent <= stack[-1]["indent"]:
                    stack.pop()

            frame = stack[-1]
            full_path = f"{frame['path']}.{key}" if frame["path"] else key
            # 合并键 `<<` 允许在同一映射里重复出现（多份锚点合并），不算冲突
            if key == "<<":
                continue
            if key in frame["keys"]:
                duplicates.append((full_path, frame["keys"][key], lineno))
            else:
                frame["keys"][key] = lineno

            rest = content[match.end():]
            if BLOCK_SCALAR_RE.search(rest.strip()):
                block_indent = indent
                continue
            stack.append({"indent": indent, "path": full_path, "keys": {}})
    return duplicates


def collect(paths: list[str]) -> list[str]:
    files: list[str] = []
    for base in paths:
        target = base if os.path.isabs(base) else os.path.join(ROOT, base)
        if os.path.isfile(target):
            files.append(target)
            continue
        for current, dirs, names in os.walk(target):
            dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
            for name in names:
                if name.endswith((".yml", ".yaml")):
                    files.append(os.path.join(current, name))
    return sorted(set(files))


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--paths", nargs="*", default=list(DEFAULT_PATHS),
                        help="要扫描的目录或文件（默认后端 + 部署 + CI 配置）")
    args = parser.parse_args()

    files = collect(args.paths)
    if not files:
        # 零对象守卫：扫不到文件不能算通过（路径改名时最容易发生）
        print("[FAIL] 一个 YAML 文件都没扫到，检查 --paths 是否写错")
        return 1

    total = 0
    for path in files:
        for key_path, first, again in check_file(path):
            total += 1
            print(f"[FAIL] {os.path.relpath(path, ROOT)}:{again} 重复键 {key_path}"
                  f"（首次出现于第 {first} 行）")

    if total:
        print(f"\n[FAIL] {len(files)} 个 YAML 文件里发现 {total} 处重复键；"
              f"YAML 重复键会让服务启动直接失败（found duplicate key），必须先合并键块")
        return 1

    print(f"[PASS] YAML 重复键门禁：扫描 {len(files)} 个文件，无重复键")
    return 0


if __name__ == "__main__":
    sys.exit(main())

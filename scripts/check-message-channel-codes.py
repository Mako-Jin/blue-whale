"""门禁：投递到 whale-message 的「消息渠道码」必须是它认识的枚举值。

为什么需要
----------
`POST /message/v1/internal/send` 的 `channels` 是**字符串数组**，跨模块传参，编译期无约束。
写错（比如 `IN_APP` 而不是 `INAPP`）不会编译失败，只会让消息服务回
`code=400 没有可识别的消息渠道`；而调用方普遍是「旁路能力」——失败被 catch 掉、
或者只在日志里留一行 WARN，**通知就静默不发了**。

真实案例（2026-11-29）：`whale-music` 的 `MusicMessageClient` 写死 `IN_APP`，
消息服务的枚举是 `MessageChannel.INAPP`，于是评论回复/审核结果通知一条都没投出去；
同仓 `whale-forum`、`whale-lms`、`whale-oa`、`whale-party` 都写的是 `INAPP`，只有它错。

判定口径
--------
1. 真源：`whale-service-message` 的 `MessageChannel` 枚举常量；
2. 被检：所有引用 `/message/v1/internal/send` 的生产者文件里，
   `CHANNEL*` / `*_CHANNELS` 常量（`"X"` 或 `List.of("X", ...)`）的字面量；
3. 字面量不在枚举里 → FAIL（给出文件名与合法值）；
4. 零对象守卫：枚举解析不到、或一个生产者都没找到 → FAIL。

用法：
    python scripts/check-message-channel-codes.py
    python scripts/check-message-channel-codes.py --backend D:/other/backend --json
"""
import argparse
import json
import os
import re
import sys

SEND_PATH_MARKER = "/message/v1/internal/send"
# 枚举文件按「包路径结尾」定位：whale-services/whale-service-message/src/main/java/com/bluewhale/message/enums/MessageChannel.java
ENUM_FILE_SUFFIX = os.path.join("message", "enums", "MessageChannel.java").replace("\\", "/")

ENUM_CONST_RE = re.compile(r"^\s*([A-Z][A-Z0-9_]+)\s*(?:,|;|\()")
CHANNEL_CONST_RE = re.compile(r"(?:CHANNEL|_CHANNELS|CHANNELS)\w*\s*=\s*(.+)")
STRING_LITERAL_RE = re.compile(r'"([A-Za-z0-9_]+)"')


def iter_files(root, suffix):
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in {"target", "node_modules", ".git"}]
        for filename in filenames:
            if filename.endswith(suffix):
                yield os.path.join(dirpath, filename)


def collect_enum_values(backend_root, errors):
    """解析 MessageChannel 枚举常量。"""
    for path in iter_files(backend_root, ".java"):
        if path.replace("\\", "/").endswith(ENUM_FILE_SUFFIX):
            values = []
            with open(path, encoding="utf-8", errors="replace") as handle:
                for line in handle:
                    match = ENUM_CONST_RE.match(line)
                    if match:
                        values.append(match.group(1))
            if values:
                return set(values), path
            errors.append(f"零对象守卫：{path} 里没解析到枚举常量")
            return set(), path
    errors.append(f"零对象守卫：找不到以 {ENUM_FILE_SUFFIX} 结尾的枚举文件，真源解析失效")
    return set(), None


def collect_channel_literals(backend_root):
    """找出所有消息生产者的渠道字面量。"""
    findings = []
    producers = 0
    for path in iter_files(backend_root, ".java"):
        with open(path, encoding="utf-8", errors="replace") as handle:
            content = handle.read()
        if SEND_PATH_MARKER not in content:
            continue
        producers += 1
        for lineno, line in enumerate(content.splitlines(), 1):
            match = CHANNEL_CONST_RE.search(line)
            if not match:
                continue
            for literal in STRING_LITERAL_RE.findall(match.group(1)):
                findings.append((path, lineno, literal))
    return producers, findings


def main():
    parser = argparse.ArgumentParser(description="消息渠道码一致性门禁")
    parser.add_argument("--backend", default="whale-backend", help="后端根目录")
    parser.add_argument("--json", action="store_true", help="以 JSON 输出结果")
    args = parser.parse_args()

    backend_root = os.path.abspath(args.backend)
    if not os.path.isdir(backend_root):
        print(f"[FAIL] 后端目录不存在：{backend_root}")
        return 1

    errors = []
    enum_values, enum_path = collect_enum_values(backend_root, errors)
    producers, findings = collect_channel_literals(backend_root)

    if producers == 0:
        errors.append(f"零对象守卫：没有任何文件引用 {SEND_PATH_MARKER}，说明扫描口径失效")
    if producers and not findings:
        errors.append("零对象守卫：找到生产者但没扫到任何 CHANNEL 字面量，说明正则失效")

    violations = []
    for path, lineno, literal in findings:
        if literal in enum_values:
            continue
        violations.append({
            "file": os.path.relpath(path, backend_root).replace("\\", "/"),
            "line": lineno,
            "value": literal,
            "allowed": sorted(enum_values),
        })

    result = {
        "enum_source": os.path.relpath(enum_path, backend_root).replace("\\", "/") if enum_path else None,
        "allowed": sorted(enum_values),
        "producers": producers,
        "literals": len(findings),
        "violations": violations,
        "errors": errors,
    }

    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
    else:
        print(f"渠道枚举 {sorted(enum_values)}（真源 {result['enum_source']}），"
              f"生产者 {producers} 个，渠道字面量 {len(findings)} 处")
        for item in violations:
            print(f"  [VIOLATION] {item['file']}:{item['line']} → {item['value']}"
                  f"（合法值 {item['allowed']}）")
        for message in errors:
            print(f"  [ERROR] {message}")

    if errors or violations:
        print(f"[FAIL] 消息渠道码门禁：{len(violations)} 处非法，{len(errors)} 个错误")
        return 1
    print("[PASS] 消息渠道码门禁：生产者使用的渠道码全部在 MessageChannel 枚举内")
    return 0


if __name__ == "__main__":
    sys.exit(main())

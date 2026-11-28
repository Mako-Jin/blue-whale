#!/usr/bin/env python3
"""门禁：Spring Bean 有多个构造器却没标 @Autowired 时，启动必炸。

## 为什么要有这条

Spring 的构造器注入规则：容器内**只有一个**构造器时自动使用；**多个**构造器时必须
显式用 `@Autowired` 指定用哪个，否则退化为「查找无参构造器」→ 启动即

    BeanInstantiationException: Failed to instantiate [X]: No default constructor found
    Caused by: java.lang.NoSuchMethodException: X.<init>()

这个坑单测发现不了（单测直接 new 或走 Spring Test 的显式装配），编译更不会拦，
只有在真正 `docker compose up` 起容器时才暴露。2026-11-28 实机巡检一次抓到两处：

- `whale-message` 的 `MessageArchiveClient`（生产 1 参 + 测试 1 参）
- `whale-ops-audit` 的 `AuditExportTaskService`（生产 2 参 + 测试 3 参）

两处都是「为了单测注入替身额外加了一个构造器」造成的。

## 判定

扫 `whale-backend/` 下带 `@Component/@Service/@Repository/@Controller/@RestController/
@Configuration` 的类（跳过 abstract），若类体内构造器 ≥ 2 且**没有任何构造器**在行首
标 `@Autowired`（含全限定名 `@org.springframework...Autowired`），即 FAIL。

注意必须限定「行首」：javadoc 里写 `{@code @Autowired}` 这类说明文字也含该子串，
裸子串匹配会把没加注解的类误判成已加（本门禁首版就踩过，负向验证才发现）。

## 用法

    python scripts/check-multi-ctor-beans.py
    python scripts/check-multi-ctor-beans.py --json

退出码：0 = 无违规；1 = 有违规或扫描对象为 0（防空扫即绿）。
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND = os.path.join(ROOT, "whale-backend")

BEAN_ANNO = re.compile(r"@(Component|Service|Repository|Controller|RestController|Configuration)\b")
CLASS_DECL = re.compile(r"((?:@\w+(?:\([^)]*\))?\s*)+)(?:public\s+)?(?:final\s+)?(class|record)\s+(\w+)")
AUTOWIRED = re.compile(r"^[ \t]*@(?:[\w.]+\.)?Autowired\b", re.M)
SKIP_DIRS = {"target", "node_modules", ".git", "build"}


def scan(backend=BACKEND):
    hits = []
    files = 0
    beans = 0
    for dirpath, dirnames, filenames in os.walk(backend):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for fn in filenames:
            if not fn.endswith(".java") or fn.endswith("package-info.java"):
                continue
            path = os.path.join(dirpath, fn)
            try:
                src = open(path, encoding="utf-8", errors="replace").read()
            except OSError:
                continue
            files += 1
            m = CLASS_DECL.search(src)
            if not m or not BEAN_ANNO.search(m.group(1)):
                continue
            if re.search(r"\babstract\s+class\b", src):
                continue
            beans += 1
            cls = m.group(3)
            body = src[m.end():]
            ctor = re.compile(r"(?<![\w.])" + re.escape(cls) + r"\s*\(")
            found = []
            for cm in ctor.finditer(body):
                before = body[max(0, cm.start() - 220):cm.start()]
                if re.search(r"\bnew\s+$", before):  # new X(...) 不是构造器声明
                    continue
                found.append(before)
            if len(found) < 2:
                continue
            if any(AUTOWIRED.search(b) for b in found):
                continue
            # 行号便于定位
            line = src[: m.start()].count("\n") + 1
            hits.append({
                "file": os.path.relpath(path, ROOT).replace("\\", "/"),
                "class": cls,
                "constructors": len(found),
                "line": line,
            })
    return hits, files, beans


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--backend", default=BACKEND, help="扫描根目录（默认 whale-backend/，便于负向验证）")
    args = ap.parse_args()

    hits, files, beans = scan(args.backend)

    if files == 0 or beans == 0:
        msg = f"扫描对象为 0（java 文件 {files} / Spring Bean {beans}），判定失败以防空扫即绿"
        if args.json:
            print(json.dumps({"gate_failed": True, "reason": msg}, ensure_ascii=False))
        else:
            print(f"[FAIL] {msg}", file=sys.stderr)
        return 1

    if hits:
        if args.json:
            print(json.dumps({"gate_failed": True, "violations": hits,
                              "scanned_files": files, "scanned_beans": beans}, ensure_ascii=False, indent=2))
        else:
            print(f"[FAIL] {len(hits)} 个 Bean 有多个构造器却未标 @Autowired，"
                  f"容器启动会报 NoSuchMethodException: X.<init>()：", file=sys.stderr)
            for h in hits:
                print(f"  {h['file']}:{h['line']}  {h['class']}（{h['constructors']} 个构造器）", file=sys.stderr)
            print("  修法：给容器要用的那个构造器加 @Autowired（测试用构造器保持 package-private）", file=sys.stderr)
        return 1

    if args.json:
        print(json.dumps({"gate_failed": False, "violations": [],
                          "scanned_files": files, "scanned_beans": beans}, ensure_ascii=False))
    else:
        print(f"[PASS] 多构造器 Bean 门禁：扫描 {files} 个 java 文件 / {beans} 个 Spring Bean，无违规")
    return 0


if __name__ == "__main__":
    sys.exit(main())

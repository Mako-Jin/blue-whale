"""门禁：服务发现用的「服务名」必须等于某个服务真实的 Nacos 注册名。

为什么需要这个门禁
------------------
跨服务调用有两种写法：
  ① 直连 URL（`http://bw-message:8094`）——`check-compose-internal-urls.py` 已经管住；
  ② 服务发现（`discoveryClient.getInstances(name)`）——**之前没有任何门禁**。

第 ② 种写错时不会启动失败、不会 5xx，而是 `getInstances` 返回空 → 客户端抛
「xxx 不可用」→ 旁路能力（通知、提及、归档）把它 catch 掉 → **只剩一行 WARN**。
真实案例（2026-11-29）：`MusicProperties.messageServiceName` 默认值写成 `whale-message`，
而消息服务注册名是 `whale-service-message`，于是评论回复/审核结果通知从来没投递成功过；
`whale-doc`、`whale-video` 的 Java 默认值同样写错，只是被 yml 覆盖着没暴露。

判定口径
--------
1. 真源 = 各 `application.yml` 的 `spring.application.name`（`${VAR:default}` 取 default）；
2. 被检对象 = Java 字段默认值 `private String xxxServiceName = "..."`，
   以及 yml 里 `xxx-service-name:` / `xxx-service:` 的取值（`${VAR:default}` 取 default）；
3. 取值形如 `whale-*` 却不在真源集合里 → FAIL（列出文件、行号、错值与最接近的合法名）；
4. **零对象守卫**：解析不到任何注册名、或一个被检对象都没扫到 → 直接 FAIL，
   避免「正则失效后永远 PASS」的假绿（本仓库已有先例）。

用法：
    python scripts/check-discovery-service-names.py
    python scripts/check-discovery-service-names.py --backend D:/other/backend --json
"""
import argparse
import difflib
import json
import os
import re
import sys

REGISTERED_NAME_RE = re.compile(r"^\s{2,}application:\s*$")
REGISTERED_NAME_LINE_RE = re.compile(r"^\s+name:\s*(\S+)\s*$")
PLACEHOLDER_RE = re.compile(r"^\$\{[^:}]+:([^}]*)\}$")

JAVA_DEFAULT_RE = re.compile(r'private\s+String\s+\w*[Ss]erviceName\s*=\s*"([^"]+)"')
YML_SERVICE_KEY_RE = re.compile(r"^\s+[\w-]*service(?:-name)?:\s*(\S+)\s*$")
# 常量与直调字面量：`private static final String SERVICE_NAME = "whale-file"`、
# `discoveryClient.getInstances("whale-file")`。2026-11-29 实机探针发现这两类完全没被覆盖，
# 于是 doc/oa/pdm/lms/party/music 里 14 处旧名（whale-file / whale-message / whale-workflow）
# 一路绿着——投影到线上就是「附件服务不可用」「通知发不出去」这类只剩 WARN 的静默失败。
JAVA_SERVICE_CONST_RE = re.compile(r'static\s+final\s+String\s+\w*(?:SERVICE|ServiceName)\w*\s*=\s*"([^"]+)"')
JAVA_GET_INSTANCES_RE = re.compile(r'getInstances\(\s*"([^"]+)"\s*\)')


def strip_env_placeholder(value):
    """`${VAR:default}` 取 default；无默认值返回 None（视为动态，不做静态判定）。"""
    value = value.strip().strip('"').strip("'")
    match = PLACEHOLDER_RE.match(value)
    if match:
        inner = match.group(1).strip()
        return inner or None
    if value.startswith("${"):
        return None
    return value


def collect_registered_names(backend_root, errors):
    """从各 application.yml 收集 spring.application.name。"""
    names = {}
    for dirpath, dirnames, filenames in os.walk(backend_root):
        dirnames[:] = [d for d in dirnames if d not in {"target", "node_modules", ".git"}]
        if os.path.basename(dirpath) != "resources":
            continue
        for filename in filenames:
            if not filename.startswith("application") or not filename.endswith((".yml", ".yaml")):
                continue
            path = os.path.join(dirpath, filename)
            in_app_block = False
            with open(path, encoding="utf-8", errors="replace") as handle:
                for line in handle:
                    if re.match(r"^\s{0,4}application:\s*$", line) and len(line) - len(line.lstrip()) <= 4:
                        in_app_block = True
                        continue
                    if in_app_block:
                        match = REGISTERED_NAME_LINE_RE.match(line)
                        if match:
                            name = strip_env_placeholder(match.group(1))
                            if name:
                                names.setdefault(name, path)
                            in_app_block = False
                        elif line.strip() and not line.startswith(" " * 4):
                            in_app_block = False
    if not names:
        errors.append("零对象守卫：没有解析到任何 spring.application.name，说明真源解析失效")
    return names


def collect_candidates(backend_root):
    """收集所有「服务名」取值：Java 默认值/常量/直调字面量 + yml 配置项。"""
    candidates = []
    for dirpath, dirnames, filenames in os.walk(backend_root):
        dirnames[:] = [d for d in dirnames if d not in {"target", "node_modules", ".git"}]
        for filename in filenames:
            path = os.path.join(dirpath, filename)
            if filename.endswith(".java"):
                # 测试源码里的服务名多为「任意标签」（BPMN 模块名、路由非法用例），不作为被检对象；
                # 但 Java 默认值这条既有口径保持全量扫描，避免收紧后丢掉历史覆盖。
                is_test = "/src/test/" in path.replace(os.sep, "/")
                with open(path, encoding="utf-8", errors="replace") as handle:
                    for lineno, line in enumerate(handle, 1):
                        for match in JAVA_DEFAULT_RE.finditer(line):
                            candidates.append((path, lineno, match.group(1), "java-default"))
                        if is_test:
                            continue
                        for match in JAVA_SERVICE_CONST_RE.finditer(line):
                            candidates.append((path, lineno, match.group(1), "java-const"))
                        for match in JAVA_GET_INSTANCES_RE.finditer(line):
                            candidates.append((path, lineno, match.group(1), "java-call"))
            elif filename.startswith("application") and filename.endswith((".yml", ".yaml")):
                with open(path, encoding="utf-8", errors="replace") as handle:
                    for lineno, line in enumerate(handle, 1):
                        match = YML_SERVICE_KEY_RE.match(line)
                        if not match:
                            continue
                        value = strip_env_placeholder(match.group(1))
                        if value:
                            candidates.append((path, lineno, value, "yml"))
    return candidates


def suggest_name(value, registered):
    """给错值猜一个最可能的合法名。

    先按「后缀匹配」——本仓库的命名习惯是 `whale-xxx` 与 `whale-service-xxx` 并存，
    写错时几乎都是漏了/多了 `-service` 段，`difflib` 反而会猜成短名（如 whale-mes）。
    """
    suffix = value[len("whale-"):] if value.startswith("whale-") else value
    if suffix:
        tails = sorted(name for name in registered if name.endswith("-" + suffix))
        if len(tails) == 1:
            return tails[0]
        if tails:
            return tails[0]
    matches = difflib.get_close_matches(value, list(registered), n=1, cutoff=0.6)
    return matches[0] if matches else None


def main():
    parser = argparse.ArgumentParser(description="服务发现服务名一致性门禁")
    parser.add_argument("--backend", default="whale-backend", help="后端根目录")
    parser.add_argument("--json", action="store_true", help="以 JSON 输出结果")
    args = parser.parse_args()

    backend_root = os.path.abspath(args.backend)
    if not os.path.isdir(backend_root):
        print(f"[FAIL] 后端目录不存在：{backend_root}")
        return 1

    errors = []
    registered = collect_registered_names(backend_root, errors)
    candidates = collect_candidates(backend_root)

    if not candidates:
        errors.append("零对象守卫：没有扫到任何「服务名」配置（Java 默认值 / yml service-name），说明扫描逻辑失效")
    elif not any(item[3] in {"java-const", "java-call"} for item in candidates):
        # 仓库里确实存在 static final SERVICE_NAME 与 getInstances("...") 两类写法；
        # 一个都扫不到只可能是正则失效，不能让门禁因此变绿
        errors.append("零对象守卫：static final 服务名常量与 getInstances(\"...\") 字面量一处都没扫到，"
                      "说明这两类扫描的正则已失效")

    violations = []
    for path, lineno, value, source in candidates:
        if not value.startswith("whale-"):
            continue  # 外部服务名（如第三方）不参与判定
        if value in registered:
            continue
        suggestion = suggest_name(value, registered)
        violations.append({
            "file": os.path.relpath(path, backend_root).replace("\\", "/"),
            "line": lineno,
            "value": value,
            "source": source,
            "suggestion": suggestion,
        })

    result = {
        "registered": sorted(registered),
        "candidates": len(candidates),
        "violations": violations,
        "errors": errors,
    }

    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
    else:
        print(f"注册名 {len(registered)} 个，服务名配置 {len(candidates)} 处")
        for item in violations:
            hint = f"（是否想写 {item['suggestion']}？）" if item["suggestion"] else ""
            print(f"  [VIOLATION] {item['file']}:{item['line']} "
                  f"{item['source']} → {item['value']}{hint}")
        for message in errors:
            print(f"  [ERROR] {message}")

    if errors or violations:
        print(f"[FAIL] 服务名一致性门禁：{len(violations)} 处不一致，{len(errors)} 个错误")
        return 1
    print(f"[PASS] 服务名一致性门禁：{len(candidates)} 处配置全部命中真实注册名")
    return 0


if __name__ == "__main__":
    sys.exit(main())

"""门禁：出站调用 `/internal/**` 的客户端必须携带内网令牌，且解析口径必须正确。

为什么需要
----------
服务侧 `InternalTokenFilter` 只对**配了令牌**的环境生效：`WHALE_INTERNAL_TOKEN` 为空时
走 fail-open（dev 仅告警放行）。于是「调用方忘带令牌头」这类缺陷在 dev 环境**永远不会
暴露**，一直到生产把令牌配上才集中 403 —— 属于典型的「只在生产炸」的静默缺陷。

同仓还存在第二种更隐蔽的写法：用 `InternalTokenProperties.resolveToken()` 取令牌。
该方法只认**共享令牌**，一旦启用「按服务签发」（`issuers`），它返回空串，
代码里的 `if (!token.isBlank())` 就直接跳过不发头 —— 请求静默变成无令牌，
服务端 403，而日志里连一行「没带令牌」都没有。正确入口是 `resolveOutboundToken()`
（issuers 模式返回 `<服务ID>.<密钥>`，否则回退共享令牌）。

判定口径
--------
1. 真源：`InternalTokenSupport.java` 必须存在且声明了默认头名，解析不到即 FAIL（防止门禁自己失效）。
2. 被检：所有「出站」Java 文件 —— 含 `/internal/` 字面量，且含 HTTP 客户端标记
   （RestClient / WebClient / HttpClient / HttpRequest / URLConnection），
   且不含 `@*Mapping` 入站注解（controller 是服务端，不需要令牌）。
   排除 `src/test/`（测试用 Mock）与 `*Properties`（配置类只持有 URL 字符串）。
3. 三类违规：
   a. 用 `resolveToken()` 取令牌 → FAIL（issuers 模式下静默不发头）；
   b. 裸 `RestClient.builder(` / `RestClient.create(` → FAIL（绕开令牌拦截器）；
   c. 既未引用 `InternalTokenSupport`/`InternalTokenProperties`，也未经由已审计的
      令牌注入辅助类（见 AUDITED_HELPERS）→ FAIL（完全没注入）。
4. 零对象守卫：出站文件数为 0 → FAIL（扫描根写错时不能静默通过）。

用法：
    python scripts/check-internal-token-clients.py
    python scripts/check-internal-token-clients.py --backend D:/other/backend --json
"""
import argparse
import json
import os
import re
import sys

# 内网路径标记：命中即视为「服务间内部接口」
INTERNAL_MARK = "/internal/"

# 出站 HTTP 客户端标记（出现任一即视为该文件自己发请求）
CLIENT_MARKERS = ("RestClient", "WebClient", "HttpClient", "HttpRequest", "URLConnection")

# 入站注解：controller 是服务端，豁免
INBOUND_MARKERS = (
    "@RequestMapping", "@GetMapping", "@PostMapping",
    "@PutMapping", "@DeleteMapping", "@PatchMapping",
)

# 已审计的令牌注入辅助类：自身内部调用 InternalTokenSupport.builder() 或持有配置，
# 调用方引用它们即视为已具备令牌能力。
AUDITED_HELPERS = ("RemoteHttpSupport", "InternalTokenSupport", "InternalTokenProperties")

# 令牌头的显式设置迹象：覆盖「统一入口以外的自建属性」写法
# （如 gateway 用 GatewayContract.Headers.INTERNAL_TOKEN）。
# 这类写法虽然口径不统一，但确实带了令牌，不作为违规——口径统一由 resolveToken 规则约束。
# 注：agent/PlatformToolClient 已于 2026-11-30 改为 InternalTokenSupport.token()/headerName()。
TOKEN_HEADER_MARKERS = ("INTERNAL_TOKEN", "X-Internal-Token")

# 实际发起请求的迹象：只有路径字符串（如 SecurityConfig 的白名单）不算出站调用
REQUEST_CALL_MARKERS = (".uri(", ".retrieve(", ".exchange(", ".send(", ".execute(", ".body(")

# 真源：令牌默认头名必须能在这里找到
SUPPORT_FILE_SUFFIX = os.path.join("internaltoken", "InternalTokenSupport.java").replace("\\", "/")
HEADER_DECL_MARKERS = ("X-Internal-Token", "getHeader()")

# 令牌解析入口：出站必须用 resolveOutboundToken()
WRONG_RESOLVER_RE = re.compile(r"\.resolveToken\s*\(\s*\)")
RIGHT_RESOLVER_MARK = "resolveOutboundToken"

# 裸客户端构建：绕开 InternalTokenSupport 的拦截器
BARE_CLIENT_RE = re.compile(r"RestClient\s*\.\s*(?:builder|create)\s*\(")


def iter_java_files(root):
    """遍历 Java 源文件，跳过构建产物与依赖目录。"""
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in {"target", "build", "node_modules", ".git"}]
        for filename in filenames:
            if filename.endswith(".java"):
                yield os.path.join(dirpath, filename)


def is_test_file(path):
    """测试源码不作为被检对象。"""
    normalized = path.replace("\\", "/")
    return "/src/test/" in normalized or normalized.endswith("Test.java")


def is_config_properties(path):
    """配置类只持有 URL/超时字符串，不发请求。"""
    return os.path.basename(path).endswith("Properties.java")


def find_support_file(backend_root):
    """定位令牌支撑类（真源），返回路径或 None。"""
    for path in iter_java_files(backend_root):
        if path.replace("\\", "/").endswith(SUPPORT_FILE_SUFFIX):
            return path
    return None


def collect_egress_files(backend_root):
    """收集出站调用 /internal/** 的文件，返回 [(path, text)]。"""
    result = []
    for path in iter_java_files(backend_root):
        if is_test_file(path) or is_config_properties(path):
            continue
        # 真源自身就是要检查的对象，不参与「是否带令牌」的判定
        if path.replace("\\", "/").endswith(SUPPORT_FILE_SUFFIX):
            continue
        with open(path, encoding="utf-8", errors="replace") as handle:
            text = handle.read()
        if INTERNAL_MARK not in text:
            continue
        if not any(marker in text for marker in CLIENT_MARKERS):
            continue
        # 含入站注解 → 服务端实现，豁免（即便同文件有客户端引用，也按服务端处理，避免误伤）
        if any(marker in text for marker in INBOUND_MARKERS):
            continue
        # 只有路径字符串、没有真正发请求的调用（如安全白名单、路由配置）→ 不是出站客户端
        if not any(marker in text for marker in REQUEST_CALL_MARKERS):
            continue
        result.append((path, text))
    return result


def judge(path, text):
    """按三类规则判定单个文件，返回违规说明列表。"""
    problems = []
    # a. 令牌解析口径
    if WRONG_RESOLVER_RE.search(text) and RIGHT_RESOLVER_MARK not in text:
        problems.append("令牌用 resolveToken() 取：启用 issuers（按服务签发）后返回空串，"
                        "会静默不发头并 403；应改用 resolveOutboundToken()")
    # b. 裸客户端构建
    for match in BARE_CLIENT_RE.finditer(text):
        line_no = text.count("\n", 0, match.start()) + 1
        problems.append(f"第 {line_no} 行裸用 RestClient.builder()/create()："
                        f"绕开令牌拦截器；应改用 InternalTokenSupport.builder()")
        break
    # c. 完全没注入
    if not any(helper in text for helper in AUDITED_HELPERS) \
            and not any(marker in text for marker in TOKEN_HEADER_MARKERS):
        problems.append("既未引用 InternalTokenSupport/InternalTokenProperties，"
                        "也无任何令牌头设置迹象（INTERNAL_TOKEN / X-Internal-Token）："
                        "内部调用不会携带令牌头，服务端启用校验后必然 403")
    return problems


def main():
    parser = argparse.ArgumentParser(description="校验出站内部调用是否携带内网令牌")
    parser.add_argument("--backend", default=None, help="后端源码根目录（默认仓库内 whale-backend）")
    parser.add_argument("--json", action="store_true", help="以 JSON 输出结果")
    args = parser.parse_args()

    repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    backend_root = args.backend or os.path.join(repo_root, "whale-backend")
    errors = []

    if not os.path.isdir(backend_root):
        errors.append(f"后端源码根目录不存在：{backend_root}")

    # 规则 1：真源可解析
    support = find_support_file(backend_root) if not errors else None
    if not errors and support is None:
        errors.append("未找到真源 InternalTokenSupport.java：无法确认令牌头口径（门禁不得空转）")
    elif support is not None:
        with open(support, encoding="utf-8", errors="replace") as handle:
            support_text = handle.read()
        if not any(marker in support_text for marker in HEADER_DECL_MARKERS):
            errors.append(f"真源 {support} 中未找到令牌头声明（{'/'.join(HEADER_DECL_MARKERS)}）")

    egress = collect_egress_files(backend_root) if not errors else []

    # 规则 4：零对象守卫
    if not errors and not egress:
        errors.append("未扫描到任何出站 /internal/** 调用（扫描根或识别规则失效，禁止静默通过）")

    findings = []
    for path, text in egress:
        problems = judge(path, text)
        if problems:
            findings.append({"file": os.path.relpath(path, repo_root).replace("\\", "/"),
                             "problems": problems})

    failed = bool(errors) or bool(findings)

    if args.json:
        print(json.dumps({
            "passed": not failed,
            "egress_files": len(egress),
            "violations": findings,
            "errors": errors,
        }, ensure_ascii=False, indent=2))
    else:
        print(f"扫描出站 /internal/** 文件：{len(egress)} 个")
        if errors:
            print("\n[门禁自身错误]")
            for item in errors:
                print(f"  ! {item}")
        if findings:
            print("\n[违规]")
            for item in findings:
                print(f"  ✗ {item['file']}")
                for problem in item["problems"]:
                    print(f"      - {problem}")
        if failed:
            print(f"\nFAIL 内网令牌门禁：{len(findings)} 个文件违规，{len(errors)} 个门禁错误")
            return 1
        print(f"\nPASS 内网令牌门禁：{len(egress)} 个出站内部调用均已携带令牌，且解析口径正确")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())

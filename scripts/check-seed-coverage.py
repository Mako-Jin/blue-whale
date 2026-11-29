#!/usr/bin/env python3
"""种子覆盖门禁：业务侧「按编码引用」的种子，必须在种子源里真的存在。

守的是什么
----------
这一类失败有个共同特征：**接口 200、日志最多一条 WARN，功能永远不生效**。

1. 通知模板：lms / party 用 `NotifyScene` 枚举把场景映射到 `template_code`，
   发送时 message 侧 `templateLookup.require()` 必填模板，缺了就回
   `404 消息模板不存在: XXX`；而调用方是「失败只留 WARN、主流程不回滚」的写法，
   于是每条通知都落 `FAILED`，谁也不知道。
   2026-11-29 实测：库里只有 `SYSTEM_NOTICE` / `MALL_ORDER_PAID`，
   lms 4 个 + party 6 个场景**一个都没有**（见 message `V12` 迁移）。

2. 流程定义：业务按 `definitionCode` 发起审批，编码在 workflow 里不存在时回
   `404 流程定义不存在`，调用方普遍「失败即降级草稿」，同样只有一句提示。
   实测 party 的 `UNION_RELIEF` 从未种过，慰问审批恒降级（见 `scripts/seed-workflow-definitions.py`）。

判定口径（全部读真源，不读副本）
------------------------------
- 引用侧：扫 `src/main/java` 里 `NotifyScene` 枚举的 `CODE("TEMPLATE_CODE"` 与
  `*DefinitionCode = "CODE"` 默认值；
- 种子侧：`whale-service-message/src/main/resources/db/**` 的 `template_code` 字面量，
  与 `scripts/seed-workflow-definitions.py` 的 `DEFINITIONS` 列表；
- **扫到 0 个引用对象即 FAIL**（防止解析规则失效后门禁空转绿）。

退出码：0 全覆盖；1 有缺口或解析不到对象。
"""

import os
import re
import sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
#: 允许把扫描根指到别处——只为验证「扫到 0 个对象必须 FAIL」这条守卫本身有效
BACKEND = os.environ.get("WHALE_GATE_BACKEND", os.path.join(REPO, "whale-backend"))
MESSAGE_DB = os.path.join(BACKEND, "whale-services", "whale-service-message", "src", "main", "resources", "db")
SEED_SCRIPT = os.path.join(REPO, "scripts", "seed-workflow-definitions.py")

#: NotifyScene 里的模板码：ENROLL("LMS_ENROLL", "报名成功通知")
NOTIFY_SCENE_RE = re.compile(r'^\s*[A-Z][A-Z0-9_]*\s*\(\s*"([A-Z][A-Z0-9_]+)"\s*,', re.MULTILINE)
#: 流程定义编码默认值：private String reliefDefinitionCode = "UNION_RELIEF";
#: 捕获字段名一起取出，便于排除「名字像流程、其实是归档分类」的字段。
DEFINITION_CODE_RE = re.compile(r'([A-Za-z_][A-Za-z0-9_]*[Dd]efinitionCode)\s*=\s*"([A-Z][A-Z0-9_]+)"')
#: message 种子里的模板码（两种写法：template_code = 'X' 与 SELECT 位置的 'X'）
SEEDED_CODE_RES = (
    re.compile(r"template_code\s*=\s*'([A-Z][A-Z0-9_]+)'"),
    re.compile(r"SELECT\s+\d+\s*,\s*\d+\s*,\s*'([A-Z][A-Z0-9_]+)'"),
)


def iter_files(root, name=None, suffix=".java"):
    for dirpath, _, filenames in os.walk(root):
        if os.sep + "target" + os.sep in dirpath + os.sep:
            continue
        for filename in filenames:
            if name and filename != name:
                continue
            if not name and not filename.endswith(suffix):
                continue
            yield os.path.join(dirpath, filename)


def collect_notify_scene_codes():
    """收集所有 NotifyScene 枚举声明的模板码。"""
    found = {}
    for path in iter_files(BACKEND, name="NotifyScene.java"):
        with open(path, encoding="utf-8") as handle:
            text = handle.read()
        for code in NOTIFY_SCENE_RE.findall(text):
            rel = os.path.relpath(path, REPO)
            found.setdefault(code, rel)
    return found


def collect_definition_codes():
    """收集业务侧按编码引用**工作流**流程定义的编码。

    `*DefinitionCode` 这个命名有歧义，实测三种含义，只有第一种需要 workflow 种子：
    - `reliefDefinitionCode  = "UNION_RELIEF"` —— 真的按编码发起 workflow（必须有定义）；
    - `archiveDefinitionCode = "DOC_PAGE"`     —— **归档业务分类编码**，与 workflow 无关，
      且当前是未使用字段，纳进来就是假缺口 → 按字段名前缀 `archive` 排除；
    - `approvalDefinitionCode = "doc_publish"` —— 仅供展示与排障，实际发起用
      `approvalDefinitionId`（Long，部署注入），小写字面量天然不匹配本规则。

    注意不能拿「同一文件里提到 workflow」当判据：编码常量多声明在 Properties 类里，
    而 `whale-service-workflow` 只出现在 client 类里，按文件判会把真引用漏掉。
    """
    found = {}
    for path in iter_files(BACKEND):
        with open(path, encoding="utf-8") as handle:
            text = handle.read()
        for field, code in DEFINITION_CODE_RE.findall(text):
            if field.lower().startswith("archive"):
                continue
            rel = os.path.relpath(path, REPO)
            found.setdefault(code, rel)
    return found


def collect_seeded_templates():
    """收集 message 种子里出现的模板码。"""
    codes = set()
    if not os.path.isdir(MESSAGE_DB):
        return codes
    for dirpath, _, filenames in os.walk(MESSAGE_DB):
        for filename in filenames:
            if not filename.endswith(".sql"):
                continue
            with open(os.path.join(dirpath, filename), encoding="utf-8") as handle:
                text = handle.read()
            for pattern in SEEDED_CODE_RES:
                codes.update(pattern.findall(text))
    return codes


def collect_seeded_definitions():
    """收集流程定义种子脚本里 ensure 的编码。"""
    if not os.path.isfile(SEED_SCRIPT):
        return set()
    with open(SEED_SCRIPT, encoding="utf-8") as handle:
        text = handle.read()
    return set(re.findall(r'"code"\s*:\s*"([A-Z][A-Z0-9_]+)"', text))


def report(title, missing, total):
    if not missing:
        print(f"[PASS] {title}：{total} 个引用全部有种子")
        return 0
    print(f"[FAIL] {title}：{len(missing)}/{total} 个引用没有种子")
    for code, source in sorted(missing.items()):
        print(f"  - {code:<26} 引用自 {source}")
    return 1


def main():
    failures = 0

    scene_codes = collect_notify_scene_codes()
    seeded_templates = collect_seeded_templates()
    if not scene_codes:
        print("[FAIL] 通知模板门禁：一个 NotifyScene 模板码都没解析到（解析规则失效？）")
        failures += 1
    elif not seeded_templates:
        print("[FAIL] 通知模板门禁：message 种子里一个模板码都没解析到（解析规则失效？）")
        failures += 1
    else:
        missing = {code: src for code, src in scene_codes.items() if code not in seeded_templates}
        failures += report("通知模板种子覆盖", missing, len(scene_codes))

    definition_codes = collect_definition_codes()
    seeded_definitions = collect_seeded_definitions()
    if not definition_codes:
        print("[FAIL] 流程定义门禁：一个 definitionCode 都没解析到（解析规则失效？）")
        failures += 1
    elif not seeded_definitions:
        print("[FAIL] 流程定义门禁：种子脚本里没解析到定义（解析规则失效？）")
        failures += 1
    else:
        missing = {code: src for code, src in definition_codes.items()
                   if code not in seeded_definitions}
        failures += report("流程定义种子覆盖", missing, len(definition_codes))

    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())

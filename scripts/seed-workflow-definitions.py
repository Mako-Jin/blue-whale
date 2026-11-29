#!/usr/bin/env python3
"""流程定义种子：把「业务侧按编码发起、但库里没有定义」的流程补进 workflow。

为什么需要
----------
业务服务大多按**流程编码**发起审批（`definitionCode`），编码不存在时 workflow 回
`404 流程定义不存在: XXX`，而调用方普遍是「失败即降级草稿」的写法——
接口仍返回 200，提示「审批服务不可用，已保存为草稿」。于是：

    线上现象 = 审批永远发不出去，但没有任何报错，只有草稿越积越多。

2026-11-29 实测正是如此：party 的 `UNION_RELIEF` 在 workflow 里根本没有定义，
提交慰问审批恒降级。contract 早前也踩过同一坑（当时用手工 curl 补的 `CONTRACT_APPROVAL`）。

本脚本把这类「必须存在的流程定义」收敛成一份幂等种子，可反复执行、不重复建定义。

用法
----
    python scripts/seed-workflow-definitions.py            # 补全部
    python scripts/seed-workflow-definitions.py UNION_RELIEF
    WORKFLOW_BASE=http://127.0.0.1:18083 python scripts/seed-workflow-definitions.py

注意：workflow 宿主端口是 **18083**（容器内监听 8083），别照容器端口写。
"""

import json
import os
import sys
import urllib.error
import urllib.request

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import smoke_internal_token as internal_token  # noqa: E402

#: workflow 宿主端口（容器内 8083，映射到 18083）
DEFAULT_BASE = os.environ.get("WORKFLOW_BASE", "http://127.0.0.1:18083")

ENSURE_PATH = "/workflow/v1/internal/definition/ensure"


def _definition(nodes, flows):
    """按 workflow 的 stateMachine 口径拼定义 JSON。"""
    return json.dumps({"type": "stateMachine", "nodes": nodes, "flows": flows},
                      ensure_ascii=False)


#: 需要保证存在的流程定义。新增时请写清「哪个服务按这个编码发起」。
DEFINITIONS = [
    {
        "code": "CONTRACT_APPROVAL",
        "name": "合同审批",
        "remark": "whale-contract 合同提交审批（definitionCode=CONTRACT_APPROVAL）",
        "definitionJson": _definition(
            [
                {"key": "start", "type": "START_EVENT"},
                {"key": "tenant_approve", "type": "USER_TASK", "name": "租户管理员审批",
                 "assignee": "tenant_admin"},
                {"key": "end", "type": "END_EVENT"},
            ],
            [
                {"key": "f1", "from": "start", "to": "tenant_approve"},
                {"key": "f2", "from": "tenant_approve", "to": "end"},
            ],
        ),
    },
    {
        "code": "UNION_RELIEF",
        "name": "工会慰问帮扶审批",
        "remark": "whale-party 慰问帮扶提交审批（PartyProperties.reliefDefinitionCode=UNION_RELIEF）",
        "definitionJson": _definition(
            [
                {"key": "start", "type": "START_EVENT"},
                {"key": "union_approve", "type": "USER_TASK", "name": "工会管理员审批",
                 "assignee": "union_admin"},
                {"key": "end", "type": "END_EVENT"},
            ],
            [
                {"key": "f1", "from": "start", "to": "union_approve"},
                {"key": "f2", "from": "union_approve", "to": "end"},
            ],
        ),
    },
]


def ensure(base, definition):
    """调用内网 ensure 接口，返回 (ok, 说明)。"""
    payload = json.dumps(definition, ensure_ascii=False).encode("utf-8")
    request = urllib.request.Request(base + ENSURE_PATH, data=payload, method="POST")
    request.add_header("Content-Type", "application/json; charset=utf-8")
    headers = internal_token.apply({}, ENSURE_PATH)
    for name, value in headers.items():
        request.add_header(name, value)
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            body = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        return False, f"HTTP {exc.code}: {exc.read().decode('utf-8', 'replace')[:200]}"
    except Exception as exc:  # 网络/解析失败都要显式报出来，不静默跳过
        return False, f"{type(exc).__name__}: {exc}"
    if body.get("code") != 0:
        return False, f"code={body.get('code')} message={body.get('message')}"
    data = body.get("data") or {}
    return True, f"id={data.get('id')} version={data.get('version')} status={data.get('status')}"


def main():
    wanted = set(sys.argv[1:])
    targets = [d for d in DEFINITIONS if not wanted or d["code"] in wanted]
    if not targets:
        print(f"[FAIL] 没有匹配的定义：{sorted(wanted)}")
        return 1
    failures = 0
    for definition in targets:
        ok, detail = ensure(DEFAULT_BASE, definition)
        print(f"[{'OK' if ok else 'FAIL'}] {definition['code']:<20} {detail}")
        if not ok:
            failures += 1
    print(f"\n{len(targets) - failures}/{len(targets)} 个流程定义就绪")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())

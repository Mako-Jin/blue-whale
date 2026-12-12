#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""OA / PDM 链路冒烟：审批待办通知与变更通知的真实投递结果。

覆盖两条独立链路，都是「接口 200 但功能不生效」的高发区：

OA（审批待办通知）
    登记审批实例 → workflow 内网起流程 → 绑定实例 → 断言 message 侧
    `OA_APPROVAL_TODO` 记录落到 **SENT**。
    这条链路的价值在于它串起了三处曾经各自静默失效的点：
    · 执行器线程池缺租户传播（`oa-notify-*` 线程读不到 tenant → 通知全静默丢弃）；
    · 用户目录客户端只认 `Number`（Auth 按 Long 一律字符串输出 → 「账号未匹配」）；
    · 消息模板缺失（`msg_template` 无对应 templateCode → 发送 404，业务只 WARN）。

PDM（设计变更通知）
    ECR 新建/提交/审批 → ECO 新建/提交/审批 → 通知单新建/发布 → 断言
    `pdm_chg_notify_log` 落 **SUCCESS**。PDM 自带通知日志表，失败会留 `lastError`，
    是「发送失败但界面显示已通知」的直接证据。

用法
----
    python scripts/oa-pdm-chain-smoke.py            # 两条都跑
    python scripts/oa-pdm-chain-smoke.py oa         # 只跑 OA
    QA_BASE=http://127.0.0.1:8080 python scripts/oa-pdm-chain-smoke.py

凭据（按优先级）：`QA_USERNAME`/`QA_PASSWORD` → `QA_CRED_FILE` → `deploy/backend/.env`。
只输出状态码与关键字段，不打印口令与令牌。
退出码：0 全绿；1 有失败；2 缺凭据（未验证）。
"""

from __future__ import annotations

import json
import os
import sys
import time
import urllib.error
import urllib.request

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import smoke_internal_token as internal_token  # noqa: E402
import qa_credentials  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENV_FILE = os.environ.get("QA_ENV_FILE", os.path.join(ROOT, "deploy", "backend", ".env"))
BASE = os.environ.get("QA_BASE", "http://127.0.0.1:8080")
WORKFLOW_BASE = os.environ.get("WORKFLOW_BASE", "http://127.0.0.1:18083")

PASS: list[str] = []
FAIL: list[str] = []


def load_env() -> dict[str, str]:
    """读 .env（KEY=VALUE），文件不存在返回空字典。"""
    values: dict[str, str] = {}
    if not os.path.exists(ENV_FILE):
        return values
    with open(ENV_FILE, encoding="utf-8", errors="replace") as handle:
        for line in handle:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, value = line.partition("=")
            values[key.strip()] = value.strip()
    return values


def credentials() -> tuple[str, str]:
    """按优先级取测试账号凭据。"""
    env = load_env()
    user = os.environ.get("QA_USERNAME") or env.get("QA_ADMIN_USER", "")
    password = os.environ.get("QA_PASSWORD") or env.get("QA_ADMIN_PASSWORD", "")
    cred_file = os.environ.get("QA_CRED_FILE")
    if cred_file and os.path.exists(cred_file):
        with open(cred_file, encoding="utf-8", errors="replace") as handle:
            lines = [line.strip() for line in handle.read().splitlines() if line.strip()]
        if len(lines) >= 2:
            user, password = lines[0], lines[1]
    return user, password


def call(method: str, path: str, token: str | None = None, body=None,
         base: str | None = None, extra: dict[str, str] | None = None) -> tuple[int, dict]:
    """发 JSON 请求，返回 (HTTP 状态码, 响应体)。"""
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json; charset=utf-8", "Accept": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    if extra:
        headers.update(extra)
    request = urllib.request.Request((base or BASE) + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.status, json.loads(response.read() or b"{}")
    except urllib.error.HTTPError as exc:
        raw = exc.read()
        try:
            return exc.code, json.loads(raw or b"{}")
        except json.JSONDecodeError:
            return exc.code, {"raw": raw.decode("utf-8", "replace")[:300]}
    except urllib.error.URLError as exc:
        return 0, {"message": f"网关不可达: {exc.reason}"}


def check(name: str, ok: bool, detail: str = "") -> bool:
    """记一条断言。"""
    if ok:
        PASS.append(name)
        print(f"  [PASS] {name}" + (f" — {detail}" if detail else ""))
    else:
        FAIL.append(f"{name} {detail}".strip())
        print(f"  [FAIL] {name}" + (f" — {detail}" if detail else ""))
    return ok


def login() -> tuple[str, str, int]:
    """登录并返回 (accessToken, username, tenantId)。"""
    user, password = credentials()
    if not password:
        print(qa_credentials.missing_credential_hint())
        sys.exit(2)
    status, payload = call("POST", "/auth/v1/login", body={"username": user, "password": password})
    data = payload.get("data") or {}
    token = data.get("accessToken") or data.get("token") or ""
    tenant = int(data.get("tenantId") or 0)
    if status != 200 or not token:
        print(qa_credentials.login_failure_hint(status, payload, user), file=sys.stderr)
        sys.exit(1)
    return token, user, tenant


def current_user_id(token: str, username: str) -> int | None:
    """按账号精确查用户ID（Auth 的 id 是字符串，必须宽松解析）。"""
    status, payload = call("GET", f"/user/v1/page?current=1&size=10&keyword={username}", token=token)
    for record in (payload.get("data") or {}).get("records") or []:
        if username.lower() == str(record.get("username") or "").lower():
            try:
                return int(str(record.get("id")))
            except (TypeError, ValueError):
                continue
    return None


# --------------------------------------------------------------------------- OA


def run_oa(token: str, username: str, tenant: int) -> int:
    """OA：登记 → 起流程 → 绑定 → 断言待办通知 SENT。"""
    print("\n[OA] 审批待办通知链路")
    stamp = time.strftime("%H%M%S")
    # 登记按 (businessType, businessId) 幂等：每次跑换一个业务ID，避免复用已绑定的旧实例
    business_id = int(time.time())
    user_id = current_user_id(token, username)
    if not check("OA 取当前用户ID", user_id is not None, f"username={username}"):
        return 1

    status, payload = call("POST", "/oa/v1/approval/instance", token=token, body={
        "businessType": "LEAVE",
        "businessId": business_id,
        "businessCode": f"LEAVE-CHAIN-{stamp}",
        "definitionCode": "OA_LEAVE",
        "title": f"链路冒烟请假单 {stamp}",
        "initiatorId": user_id,
        "initiatorName": username,
        "businessUrl": f"/oa/leave/{business_id}",
    })
    instance = payload.get("data") or {}
    instance_id = instance.get("id")
    if not check("OA 登记审批实例", status == 200 and payload.get("code") == 0 and bool(instance_id),
                 f"HTTP {status} {payload.get('message')}"):
        return 1

    status, payload = call("POST", "/workflow/v1/internal/instance/start", base=WORKFLOW_BASE,
                           extra=internal_token.apply({}, "/workflow/v1/internal/instance/start"),
                           body={
                               "definitionCode": "OA_LEAVE",
                               "title": f"链路冒烟请假单 {stamp}",
                               "businessKey": f"LEAVE-CHAIN-{stamp}",
                               "initiator": username,
                               "assigneeOverrides": {"dept_manager": [username]},
                               "variables": {"applicant": username},
                           })
    workflow_id = (payload.get("data") or {}).get("id")
    if not check("OA 起 workflow 流程实例", payload.get("code") == 0 and bool(workflow_id),
                 f"HTTP {status} {payload.get('message')}（缺定义时先跑 scripts/seed-workflow-definitions.py）"):
        return 1

    status, payload = call("PUT", f"/oa/v1/approval/instance/{instance_id}/workflow?workflowInstanceId={workflow_id}",
                           token=token)
    if not check("OA 绑定流程实例", payload.get("code") == 0, f"HTTP {status} {payload.get('message')}"):
        return 1

    # 待办通知是 AFTER_COMMIT + 异步投递，轮询等它落库
    record = None
    for _ in range(20):
        time.sleep(1)
        status, payload = call("GET", "/message/v1/record/page?current=1&size=20&bizType=OA_APPROVAL", token=token)
        for item in (payload.get("data") or {}).get("records") or []:
            if str(item.get("idempotencyKey") or "").startswith(f"OA_TODO:{workflow_id}:"):
                record = item
                break
        if record:
            break

    if not check("OA 生成待办通知记录", record is not None, f"workflowInstanceId={workflow_id}"):
        return 1
    check("OA 待办通知投递成功", record.get("status") == "SENT",
          f"status={record.get('status')} template={record.get('templateCode')}")
    check("OA 待办通知模板正确", record.get("templateCode") == "OA_APPROVAL_TODO",
          f"template={record.get('templateCode')}")
    return 0


# -------------------------------------------------------------------------- PDM


def run_pdm(token: str, username: str) -> int:
    """PDM：ECR → ECO → 通知单 → 发布 → 断言通知日志 SUCCESS。"""
    print("\n[PDM] 设计变更通知链路")
    stamp = time.strftime("%H%M%S")
    user_id = current_user_id(token, username)
    if not check("PDM 取当前用户ID", user_id is not None, f"username={username}"):
        return 1

    status, payload = call("POST", "/pdm/v1/change/request", token=token, body={
        "changeReason": f"链路冒烟变更 {stamp}",
        "changeScope": "降本验证",
        "impactObjects": [{
            "objectType": "PART",
            "objectId": 1001,
            "objectCode": "P-SMOKE-1",
            "objectName": "冒烟零件",
        }],
    })
    ecr = payload.get("data") or {}
    ecr_id = ecr.get("id")
    if not check("PDM 新建变更申请(ECR)", payload.get("code") == 0 and bool(ecr_id),
                 f"HTTP {status} {payload.get('message')}"):
        return 1

    for label, path, body in (
        ("PDM 提交变更申请", f"/pdm/v1/change/request/{ecr_id}/submit", None),
        ("PDM 审批通过变更申请", f"/pdm/v1/change/request/{ecr_id}/approve", {"comment": "冒烟通过"}),
    ):
        status, payload = call("POST", path, token=token, body=body)
        if not check(label, payload.get("code") == 0, f"HTTP {status} {payload.get('message')}"):
            return 1

    status, payload = call("POST", "/pdm/v1/change/order", token=token,
                           body={"ecrId": ecr_id, "title": f"链路冒烟变更单 {stamp}"})
    eco_id = (payload.get("data") or {}).get("id")
    if not check("PDM 新建变更单(ECO)", payload.get("code") == 0 and bool(eco_id),
                 f"HTTP {status} {payload.get('message')}"):
        return 1

    for label, path, body in (
        ("PDM 变更单影响评估", f"/pdm/v1/change/order/{eco_id}/assess",
         {"impactAssessment": "影响 1 个零件，需同步图纸", "executePlan": "冒烟执行计划"}),
        ("PDM 新增变更任务", f"/pdm/v1/change/order/{eco_id}/tasks",
         {"taskName": "更新图纸", "taskType": "DESIGN", "planDesc": "冒烟任务"}),
        ("PDM 提交变更单", f"/pdm/v1/change/order/{eco_id}/submit", None),
        ("PDM 审批通过变更单", f"/pdm/v1/change/order/{eco_id}/approve", {"comment": "冒烟通过"}),
    ):
        status, payload = call("POST", path, token=token, body=body)
        if not check(label, payload.get("code") == 0, f"HTTP {status} {payload.get('message')}"):
            return 1

    effective_from = time.strftime("%Y-%m-%dT%H:%M:%S", time.localtime(time.time() + 86400))
    status, payload = call("POST", "/pdm/v1/change/notice", token=token, body={
        "ecoId": eco_id,
        "title": f"链路冒烟变更通知 {stamp}",
        "content": "冒烟验证变更通知投递",
        "notifyTargets": [user_id],
        "notifyChannels": ["INAPP"],
        "effectiveFrom": effective_from,
    })
    notice_id = (payload.get("data") or {}).get("id")
    if not check("PDM 新建变更通知", payload.get("code") == 0 and bool(notice_id),
                 f"HTTP {status} {payload.get('message')}"):
        return 1

    status, payload = call("POST", f"/pdm/v1/change/notice/{notice_id}/notify", token=token)
    if not check("PDM 发布变更通知", payload.get("code") == 0, f"HTTP {status} {payload.get('message')}"):
        return 1

    logs = []
    for _ in range(10):
        status, payload = call("GET", f"/pdm/v1/change/notice/{notice_id}/notify-logs?current=1&size=10", token=token)
        logs = ((payload.get("data") or {}).get("records")) or []
        if logs:
            break
        time.sleep(1)
    if not check("PDM 生成通知日志", bool(logs), f"noticeId={notice_id}"):
        return 1
    latest = logs[0]
    check("PDM 通知投递成功", latest.get("status") in ("SUCCESS", 1, "1"),
          f"status={latest.get('status')} lastError={latest.get('lastError')}")
    return 0


def main() -> int:
    targets = set(arg.lower() for arg in sys.argv[1:]) or {"oa", "pdm"}
    token, username, tenant = login()
    print(f"[LOGIN] {username} tenant={tenant}")
    if "oa" in targets:
        run_oa(token, username, tenant)
    if "pdm" in targets:
        run_pdm(token, username)
    print(f"\n汇总：{len(PASS)} PASS / {len(FAIL)} FAIL")
    for item in FAIL:
        print("  -", item)
    return 0 if not FAIL else 1


if __name__ == "__main__":
    sys.exit(main())

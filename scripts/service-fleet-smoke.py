#!/usr/bin/env python3
"""服务集群实机巡检：按批拉起 compose 服务，验证「能启动 + 健康 + HTTP 端点可用」。

对应待办总账 B1「各服务实机待环境」——代码通过单测不等于起得来，本轮把 34 个
服务逐个真跑一遍。Docker VM 内存有限（约 5.65 GB），因此默认分批：每批拉起
N 个，验完停掉再起下一批。

判据（缺一不可）：
  1. 容器 `State.Health.Status == healthy`（compose 里 34 个服务都配了
     `/actuator/health` 探针，start_period 90s / retries 12）；
  2. 直连 `SERVER_PORT` 的 `/actuator/health` 返回 200 且 `status` 为 UP；
  3. `/v3/api-docs` 能返回 JSON 且 paths 数 > 0（证明 MVC 映射真的注册了，
     而不只是 Tomcat 起了个壳）。

失败时抓 `docker logs` 里的关键行（Spring 启动失败模板），直接给结论。

用法：
    python scripts/service-fleet-smoke.py --all-default          # 全部无 profile 服务
    python scripts/service-fleet-smoke.py --services pay,oa,mes  # 指定服务
    python scripts/service-fleet-smoke.py --services pay --keep  # 验完不停止
    python scripts/service-fleet-smoke.py --all-default --batch 3

环境变量：
    FLEET_BOOT_TIMEOUT  单批等待健康的秒数，默认 300
    FLEET_REPORT        报告输出路径，默认 .workbuddy/tmp/fleet-report.json
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COMPOSE = os.path.join(ROOT, "deploy", "backend", "docker-compose.services.yml")

# 不适用于 api-docs 判据的服务：gateway 是 WebFlux，不走 starter 的 springdoc
# （starter pom 注释已写明「网关是 WebFlux，不经本 starter」），404 是预期行为。
API_DOCS_SKIP = {"gateway": "WebFlux 网关，不经 starter springdoc"}

# Spring 启动失败的可读结论模板：命中第一条就给原因
FAIL_PATTERNS = [
    (r"Found more than one migration with version (\S+)", "迁移重版本：jar 内有多个 V{v}，需 mvn clean package"),
    (r"found duplicate key (\S+)", "YAML 重复键：{v}"),
    (r"Ambiguous mapping", "重复 URL 映射（两个契约声明了同一路径）"),
    (r"No qualifying bean of type '?([\w.]+)'?", "缺 Bean：{v}（Boot 4 注意 Jackson 用 tools.jackson）"),
    (r"Port (\d+) was already in use", "端口占用：{v}"),
    (r"Schema-validation|Migration V\d+.*failed", "迁移失败（见 flyway 日志）"),
    (r"UnsatisfiedDependencyException", "依赖注入失败（见下方 Caused by）"),
    (r"Communications link failure|Connection refused", "依赖连接失败（DB/MQ/Redis 地址或未就绪）"),
    (r"Access denied for user", "数据库鉴权失败"),
    (r"Table '[\w.]+' doesn't exist", "表不存在：{v}（迁移未跑）"),
]


def sh(args, timeout=600):
    """跑命令，返回 (rc, stdout+stderr)。"""
    p = subprocess.run(args, cwd=ROOT, capture_output=True, text=True, timeout=timeout)
    return p.returncode, (p.stdout or "") + (p.stderr or "")


def image_matches_jar(svc):
    """镜像里的 app.jar 必须与当前 jar 字节一致，否则跑的是旧代码。

    为什么不用时间比较：docker build 在层全命中缓存时，新镜像会复用旧的 Created
    时间戳（甚至 image ID 都不变），时间比时间就会误判「镜像比 jar 旧」；反过来
    用 mtime 也会被 touch/cp 干扰。直接比 sha256 才准。
    返回 (ok, 说明)。
    """
    jar = os.path.join(ROOT, "deploy", "backend", "jars", svc, "app.jar")
    if not os.path.exists(jar):
        return False, "缺 jar（先跑 Maven 构建）"
    image = f"bluewhale/whale-{svc}:dev"
    h = hashlib.sha256()
    with open(jar, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    host_sha = h.hexdigest()
    rc, out = sh(["docker", "run", "--rm", "--entrypoint", "sha256sum", image, "/app/app.jar"], timeout=120)
    if rc != 0:
        return False, f"镜像 {image} 不存在或无法读取 app.jar"
    img_sha = out.strip().split()[0] if out.strip() else ""
    if img_sha != host_sha:
        return False, f"镜像内 jar({img_sha[:12]}) ≠ 当前 jar({host_sha[:12]})，需重建镜像"
    return True, ""


def parse_compose():
    """解析 compose 得到 {service: {container, port, profiles}}。"""
    text = open(COMPOSE, encoding="utf-8").read()
    blocks = re.split(r"\n  (?=[a-z0-9-]+:\n)", text)
    out = {}
    for b in blocks[1:]:
        name = b.split(":", 1)[0].strip()
        if not re.fullmatch(r"[a-z0-9-]+", name):
            continue
        cn = re.search(r"container_name:\s*(\S+)", b)
        if not cn:
            continue  # joblogs / index 之类辅助块
        port = re.search(r'SERVER_PORT:\s*"(\d+)"', b)
        prof = re.search(r"profiles:\s*\[([^\]]*)\]", b)
        # 宿主侧端口可能不是 SERVER_PORT（workflow 的 8083 落在 Windows 保留端口段，映射到 18083），
        # 从 ports 段取真实宿主端口，否则会拿错端口去连
        pub = re.findall(r'^\s+-\s+"[\d.]+:(\d+):(\d+)"', b, re.M)
        out[name] = {
            "container": cn.group(1),
            "port": int(port.group(1)) if port else None,
            "host_port": int(pub[0][0]) if pub else None,
            "profiles": [x.strip().strip('"') for x in prof.group(1).split(",")] if prof else [],
        }
    return out


def http_json(port, path, timeout=15):
    url = f"http://127.0.0.1:{port}{path}"
    try:
        with urllib.request.urlopen(url, timeout=timeout) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read() or b"{}")
        except Exception:
            return e.code, {}
    except Exception as e:
        return None, {"error": str(e)}


def container_state(name):
    rc, out = sh(["docker", "inspect", "-f",
                  "{{.State.Status}}|{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}", name],
                 timeout=60)
    if rc != 0:
        return "missing", "none"
    st, _, hl = out.strip().partition("|")
    return st, hl


def wait_healthy(services, timeout):
    """轮询到全部 healthy 或超时；返回 {svc: (status, health)}。"""
    deadline = time.time() + timeout
    state = {}
    while True:
        allok = True
        for svc, meta in services.items():
            st, hl = container_state(meta["container"])
            state[svc] = (st, hl)
            if hl == "healthy":
                continue
            if st == "exited" or st == "dead" or st == "missing":
                continue  # 已死，不再等
            allok = False
        if allok:
            return state
        if time.time() > deadline:
            return state
        time.sleep(5)


def fail_reason(container):
    """从日志里提一条可读的启动失败原因。"""
    rc, out = sh(["docker", "logs", "--tail", "400", container], timeout=120)
    if rc != 0:
        return "无法读取日志"
    lines = out.splitlines()
    # 先抓 Caused by 的最后一条（最靠近根因）
    caused = [l for l in lines if "Caused by:" in l]
    for pat, tpl in FAIL_PATTERNS:
        for line in lines:
            m = re.search(pat, line, re.I)
            if m:
                v = m.group(1) if m.groups() else ""
                return tpl.format(v=v)
    if caused:
        return "Caused by: " + caused[-1].split("Caused by:")[-1].strip()[:180]
    err = [l for l in lines if re.search(r"ERROR|APPLICATION FAILED", l)]
    if err:
        return err[-1].strip()[:180]
    return "未匹配到已知失败模板（见容器日志）"


def check_service(svc, meta, state=None):
    """单服务三项判据。"""
    if state is None:
        state = container_state(meta["container"])
    st, hl = state
    res = {"service": svc, "container": meta["container"], "port": meta["port"],
           "state": st, "health": hl, "checks": {}, "reason": ""}
    if hl != "healthy":
        res["reason"] = f"容器状态 {st}/{hl}；" + fail_reason(meta["container"])
        return res
    probe = meta.get("host_port")
    if not probe:
        # 没映射到宿主：只在容器内自检（api-docs 无法在容器内解析，记为 SKIP）
        rc, out = sh(["docker", "exec", meta["container"], "wget", "-q", "-O", "-",
                      f"http://127.0.0.1:{meta['port']}/actuator/health"], timeout=60)
        res["checks"]["health"] = f"in-container rc={rc} {out.strip()[:60]}"
        res["checks"]["api_docs"] = "SKIP(no host port)"
        if rc != 0:
            res["reason"] = f"容器内 /actuator/health 请求失败（rc={rc}）"
        return res
    code, body = http_json(probe, "/actuator/health")
    res["checks"]["health"] = f"host={probe} http={code} status={body.get('status')}"
    if code != 200 or body.get("status") != "UP":
        res["reason"] = f"/actuator/health 非 UP（{body.get('status') or body.get('error')}）"
        return res
    if svc in API_DOCS_SKIP:
        res["checks"]["api_docs"] = f"SKIP({API_DOCS_SKIP[svc]})"
        return res
    code, docs = http_json(probe, "/v3/api-docs", timeout=30)
    paths = len(docs.get("paths") or {})
    res["checks"]["api_docs"] = f"http={code} paths={paths}"
    if code != 200 or paths == 0:
        res["reason"] = f"/v3/api-docs 无映射（http={code} paths={paths}）"
    return res


def run_batch(services, timeout, keep):
    names = list(services)
    print(f"\n=== 拉起 {len(names)} 个：{', '.join(names)}")
    # 先卡「镜像是否覆盖当前 jar」，否则后面全是假绿
    stale = {}
    for svc in names:
        ok, why = image_matches_jar(svc)
        if not ok:
            stale[svc] = why
            print(f"  FAIL {svc:12} -> {why}")
    if stale:
        return [{"service": s, "container": services[s]["container"], "port": services[s]["port"],
                 "state": "stale-image", "health": "none", "checks": {}, "reason": why}
                for s, why in stale.items()] + [
                    r for r in (_run_fresh({s: services[s] for s in names if s not in stale}, timeout, keep) or [])]

    return _run_fresh(services, timeout, keep)


def compose_cmd(services):
    """按服务集合带上所需的 --profile。

    compose 对未启用 profile 的服务会直接拒绝（service is not enabled by any
    active profile），所以巡检带 profile 的服务时必须把它的 profile 都带上。
    """
    cmd = ["docker", "compose", "-f", COMPOSE]
    for p in sorted({p for m in services.values() for p in m["profiles"]}):
        cmd += ["--profile", p]
    return cmd


def _run_fresh(services, timeout, keep):
    if not services:
        return []
    names = list(services)
    # 必须 force-recreate：镜像是新构建的，但容器可能还是旧镜像启的那个，
    # 普通 `up -d` 认为容器已存在就不会重建（"服务起来了"但跑的是昨天的代码）。
    rc, out = sh(compose_cmd(services) + ["up", "-d", "--no-deps", "--force-recreate"] + names,
                 timeout=900)
    if rc != 0:
        print("  [FAIL] compose up 失败：")
        print("  " + "\n  ".join(out.strip().splitlines()[-12:]))
        return [{"service": s, "container": services[s]["container"], "state": "up-failed",
                 "health": "none", "checks": {}, "reason": "compose up 失败（见上方输出）"} for s in names]

    state = wait_healthy(services, timeout)
    results = []
    for svc, meta in services.items():
        results.append(check_service(svc, meta, state.get(svc)))
        r = results[-1]
        mark = "PASS" if not r["reason"] else "FAIL"
        print(f"  {mark:4} {svc:12} {r['state']}/{r['health']:8} {r['checks']}")
        if r["reason"]:
            print(f"       -> {r['reason']}")

    if not keep:
        sh(compose_cmd(services) + ["stop"] + names, timeout=600)
        print(f"  已停止 {len(names)} 个容器")
    return results


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--services", help="逗号分隔的服务名")
    ap.add_argument("--all-default", action="store_true", help="全部无 profile 服务")
    ap.add_argument("--batch", type=int, default=3, help="每批个数，默认 3")
    ap.add_argument("--timeout", type=int, default=int(os.environ.get("FLEET_BOOT_TIMEOUT", "300")))
    ap.add_argument("--keep", action="store_true", help="验完不停止")
    ap.add_argument("--skip-running", action="store_true",
                    help="跳过已 healthy 的服务（注意：healthy 不代表跑的是当前镜像，默认不跳过）")
    ap.add_argument("--only-failing", action="store_true", help="只跑上次报告里失败的服务")
    args = ap.parse_args()

    all_meta = parse_compose()
    # 零对象守卫：compose 改名/挪目录后解析出 0 个服务，不能当「全部通过」
    if not all_meta:
        print(f"从 {COMPOSE} 解析到 0 个服务（防空扫即绿）", file=sys.stderr)
        return 1
    report_path = os.environ.get("FLEET_REPORT", os.path.join(ROOT, ".workbuddy", "tmp", "fleet-report.json"))

    if args.only_failing:
        if not os.path.exists(report_path):
            print(f"没有历史报告：{report_path}", file=sys.stderr)
            return 2
        prev = json.load(open(report_path, encoding="utf-8"))
        targets = [r["service"] for r in prev if r.get("reason")]
        if not targets:
            print("上次报告里没有失败项")
            return 0
    elif args.services:
        targets = [s.strip() for s in args.services.split(",") if s.strip()]
    elif args.all_default:
        targets = [s for s, m in all_meta.items() if not m["profiles"]]
    else:
        ap.error("需要 --services / --all-default / --only-failing 之一")

    unknown = [t for t in targets if t not in all_meta]
    if unknown:
        print(f"未知服务：{unknown}", file=sys.stderr)
        return 2
    if not targets:
        print("目标服务数为 0（防空扫即绿）", file=sys.stderr)
        return 1

    # 跳过已健康的
    todo = []
    for t in targets:
        st, hl = container_state(all_meta[t]["container"])
        if args.skip_running and hl == "healthy":
            print(f"  跳过 {t}（已 healthy）")
            continue
        todo.append(t)

    if not todo:
        print("没有需要巡检的服务")
        return 0

    all_results = []
    for i in range(0, len(todo), args.batch):
        chunk = todo[i:i + args.batch]
        all_results.extend(run_batch({s: all_meta[s] for s in chunk}, args.timeout, args.keep))

    os.makedirs(os.path.dirname(report_path), exist_ok=True)
    json.dump(all_results, open(report_path, "w", encoding="utf-8"), ensure_ascii=False, indent=2)

    ok = [r for r in all_results if not r["reason"]]
    bad = [r for r in all_results if r["reason"]]
    print(f"\n===== 汇总：{len(ok)}/{len(all_results)} 通过 =====")
    if bad:
        print("失败：" + ", ".join(r["service"] for r in bad))
    print(f"报告：{report_path}")
    return 0 if not bad else 1


if __name__ == "__main__":
    sys.exit(main())

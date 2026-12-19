#!/usr/bin/env bash
# ============================================================
# 构建后端服务的运行时镜像（吃已 package 好的 jar，不做 Maven 构建）
#
# 用法：
#   scripts/dev/build-service-images.sh                 # 全部 33 个服务
#   scripts/dev/build-service-images.sh crm oa job      # 只构建指定服务
#   scripts/dev/build-service-images.sh --list          # 列出服务名与 jar 目录
#
# 前置：
#   1) mvn -o -DskipTests -Dcheckstyle.skip=true -Dmaven.test.skip=true package
#   2) Docker 引擎可用，且 VM 余量 > 1G（低于此值 buildkit 会把引擎拖死）：
#        docker exec bw-redis grep MemAvailable /proc/meminfo
#
# 说明：
#   - 每个服务的 build context 只放一个 app.jar（jars/<svc>/app.jar）；
#     放整个 deploy/backend 会让每次构建重复上传数百 MB，buildkit 直接 EOF。
#   - 基础镜像本机只有 wget 没有 curl，镜像内也不做 RUN（buildkit 在 RUN 层偶发 rpc EOF）。
# ============================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DOCKERFILE="$ROOT/deploy/backend/Dockerfile.runtime"
JARS_DIR="$ROOT/deploy/backend/jars"

# 服务名:jar 所在模块目录（auth 的产物在 starter 子模块）
SERVICE_JAR_DIRS=(
  "gateway:whale-backend/whale-services/whale-service-gateway"
  "auth:whale-backend/whale-services/whale-service-auth/whale-service-auth-starter"
  "pay:whale-backend/whale-services/whale-service-pay"
  "erp:whale-backend/whale-apps/whale-erp"
  "oa:whale-backend/whale-apps/whale-oa"
  "workflow:whale-backend/whale-services/whale-service-workflow"
  "mes:whale-backend/whale-apps/whale-mes"
  "message:whale-backend/whale-services/whale-service-message"
  "job:whale-backend/whale-services/whale-service-job"
  "crm:whale-backend/whale-apps/whale-crm"
  "doc:whale-backend/whale-services/whale-doc"
  "video:whale-backend/whale-services/whale-video"
  "music:whale-backend/whale-services/whale-music"
  "archive:whale-backend/whale-services/whale-archive"
  "audit:whale-backend/whale-ops/whale-ops-audit"
  "lms:whale-backend/whale-apps/whale-lms"
  "party:whale-backend/whale-apps/whale-party"
  "pdm:whale-backend/whale-apps/whale-pdm"
  "form:whale-backend/whale-services/whale-service-form"
  "file:whale-backend/whale-services/whale-service-file/whale-service-file-web"
  "farm:whale-backend/whale-services/whale-farm"
  "contract:whale-backend/whale-apps/whale-contract"
  "mall:whale-backend/whale-apps/whale-mall"
  "pm:whale-backend/whale-apps/whale-pm"
  "alert:whale-backend/whale-ops/whale-ops-alert"
  "monitor:whale-backend/whale-ops/whale-monitor"
  "agent:whale-backend/whale-services/whale-agent"
  "assistant:whale-backend/whale-services/whale-assistant"
  "service-im:whale-backend/whale-services/whale-service-im"
  "iot:whale-backend/whale-services/whale-iot"
  "mail:whale-backend/whale-services/whale-service-mail"
  "service-map:whale-backend/whale-services/whale-service-map"
  "scene:whale-backend/whale-services/whale-scene"
  "twin:whale-backend/whale-services/whale-twin"
  "forum:whale-backend/whale-services/whale-forum"
  "bi:whale-backend/whale-services/whale-bi"
)

jar_dir_of() {
  local name="$1"
  for entry in "${SERVICE_JAR_DIRS[@]}"; do
    if [ "${entry%%:*}" = "$name" ]; then
      printf '%s' "${entry#*:}"
      return 0
    fi
  done
  return 1
}

# jar 内迁移版本冲突预检。
#
# 迁移文件改名或删除后，旧文件会以原名留在 target/classes 里；增量 `mvn package` 不打 clean，
# 就会把「V5__file_tenant_quota.sql」和「V5__file_share.sql」两份同版本号一起打进 BOOT-INF。
# 这种镜像能构建成功、能推送，容器一启动就是
# `Found more than one migration with version 5` + 重启循环（2026-11-28 实测于 whale-file）。
# 所以构建镜像前先扫 jar，发现同版本即失败，并提示改用 clean package。
check_jar_migrations() {
  local jar="$1" name="$2"
  python3 - "$jar" "$name" <<'PY'
import collections
import re
import sys
import zipfile

jar, name = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(jar) as archive:
    entries = [n for n in archive.namelist()
               if "/db/migration/" in n and re.search(r"/V\d+__.*\.sql$", n)]
by_version = collections.defaultdict(list)
for entry in entries:
    version = int(re.search(r"/V(\d+)__", entry).group(1))
    by_version[version].append(entry.rsplit("/", 1)[-1])
duplicates = {v: files for v, files in by_version.items() if len(files) > 1}
if duplicates:
    print(f"  [FAIL] {name} 的 jar 内有同版本迁移文件：", file=sys.stderr)
    for version, files in sorted(duplicates.items()):
        print(f"    V{version}: {', '.join(sorted(files))}", file=sys.stderr)
    print("  多为改名/删除迁移后 target/classes 未清理，改用 `mvn clean package` 重打 jar", file=sys.stderr)
    sys.exit(1)
print(f"  迁移预检：{len(entries)} 个文件，无同版本冲突")
PY
}

# Redis 探活预检。
#
# jar 里带 spring-data-redis（多为经 starter 传递引入，服务代码本身不用 Redis），但 compose 该服务块
# 没有任何 REDIS 键时，容器内 RedisProperties 回落到 localhost:6379 → `/actuator/health` 的
# Redis 探活恒 DOWN，容器永远 unhealthy（2026-11-28 首次起 whale-erp 实测：Tomcat 已就绪，
# 健康检查却一直 DOWN，`depends_on: service_healthy` 的服务会跟着起不来）。
check_jar_redis() {
  local jar="$1" name="$2"
  python3 - "$jar" "$name" "$ROOT/deploy/backend/docker-compose.services.yml" <<'PY'
import re
import sys
import zipfile

jar, name, compose_path = sys.argv[1], sys.argv[2], sys.argv[3]
with zipfile.ZipFile(jar) as archive:
    if not any(n.startswith("BOOT-INF/lib/spring-data-redis") for n in archive.namelist()):
        sys.exit(0)
try:
    text = open(compose_path, encoding="utf-8").read()
except OSError:
    sys.exit(0)
marker = f"container_name: bw-{name}"
idx = text.find(marker)
if idx < 0:
    print(f"  [WARN] {name}: compose 里找不到 {marker}，跳过 Redis 预检")
    sys.exit(0)
rest = text[idx:]
end = re.search(r"\n  [a-z0-9-]+:\n", rest)
block = rest[: end.start()] if end else rest
if re.search(r"^\s+(SPRING_DATA_REDIS_HOST|REDIS_HOST|WHALE_\w*REDIS\w*):", block, re.M):
    sys.exit(0)
print(f"  [FAIL] {name} 的 jar 含 spring-data-redis，但 compose 服务块未注入 Redis 主机：", file=sys.stderr)
print("    容器内会回落到 localhost:6379，/actuator/health 的 Redis 探活恒 DOWN（服务本身可能并不用 Redis）", file=sys.stderr)
print("    修法：给该块补 SPRING_DATA_REDIS_HOST / SPRING_DATA_REDIS_PORT（参照 bw-erp）", file=sys.stderr)
sys.exit(1)
PY
}

if [ "${1:-}" = "--list" ]; then
  for entry in "${SERVICE_JAR_DIRS[@]}"; do
    printf '%-10s %s\n' "${entry%%:*}" "${entry#*:}"
  done
  exit 0
fi

if [ "$#" -gt 0 ]; then
  TARGETS=("$@")
else
  TARGETS=()
  for entry in "${SERVICE_JAR_DIRS[@]}"; do
    TARGETS+=("${entry%%:*}")
  done
fi

# 内存红线：可用内存不足时先停非必需容器，硬构建会让整个引擎失联
if docker info >/dev/null 2>&1; then
  AVAIL_KB="$(docker exec bw-redis grep MemAvailable /proc/meminfo 2>/dev/null | tr -dc '0-9' || true)"
  if [ -n "${AVAIL_KB:-}" ] && [ "$AVAIL_KB" -lt 1048576 ]; then
    echo "Docker VM 可用内存仅 $((AVAIL_KB / 1024))MB（红线 1024MB），先停非必需容器再构建" >&2
    exit 1
  fi
  if [ -n "${AVAIL_KB:-}" ]; then
    echo "Docker VM 可用内存：$((AVAIL_KB / 1024))MB"
  fi
else
  echo "警告：Docker 引擎不可用，仅整理构建上下文，跳过 docker build" >&2
fi

for name in "${TARGETS[@]}"; do
  if ! module_dir="$(jar_dir_of "$name")"; then
    echo "未知服务：$name（用 --list 查看可用服务名）" >&2
    exit 1
  fi
  # 取最新 jar（-t）：模块改名后 target 里可能残留旧名 jar（如 whale-im.jar 与
  # whale-service-im.jar 并存），按字典序 head -1 会复制到旧 jar → 镜像构建成功但跑旧代码。
  jar="$(ls -t "$ROOT/$module_dir"/target/*.jar 2>/dev/null | grep -v 'sources\|javadoc\|original-' | head -1 || true)"
  if [ -z "$jar" ]; then
    echo "缺少 jar：$module_dir/target/*.jar，先执行 mvn package" >&2
    exit 1
  fi
  mkdir -p "$JARS_DIR/$name"
  cp "$jar" "$JARS_DIR/$name/app.jar"
  check_jar_migrations "$JARS_DIR/$name/app.jar" "$name"
  check_jar_redis "$JARS_DIR/$name/app.jar" "$name"
  echo "→ $name  ($(du -h "$JARS_DIR/$name/app.jar" | cut -f1))"
  if docker info >/dev/null 2>&1; then
    docker build -q -f "$DOCKERFILE" -t "bluewhale/whale-$name:dev" "$JARS_DIR/$name" >/dev/null
    echo "  image: bluewhale/whale-$name:dev"
  fi
done

echo "完成：${#TARGETS[@]} 个服务"

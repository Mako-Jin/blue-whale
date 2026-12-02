#!/usr/bin/env python3
"""KingbaseES 迁移脚本加载器（MySQL 方言 -> 金仓 MySQL 兼容模式）。

背景：Flyway Community 不识别 KingbaseES，国产库迁移脚本按 vendor 另行加载。
本脚本读取服务 `db/migration/V*.sql`，做最小方言转换后在金仓按版本升序执行：

1. 去掉表选项尾（ENGINE / DEFAULT CHARSET / COLLATE / 表级 COMMENT）；
2. 去掉 `ADD COLUMN ... AFTER <col>` 的物理排序子句；
3. `ALTER TABLE ... DROP INDEX x` -> `DROP CONSTRAINT x`；
4. `ALTER TABLE ... ADD [UNIQUE] KEY x (...)` -> `CREATE [UNIQUE] INDEX x ON ...`；
5. 提取 `SET @ddl := IF(@has = 0, '<DDL>', 'SELECT 1')` 中的实际 DDL，
   并移除 information_schema 守卫与 PREPARE/EXECUTE 动态执行语句。

注意：金仓系统目录以 `sys_*` 命名（`sys_user`、`sys_roles` 等），与业务表 `sys_user` 同名。
脚本默认把表建在独立 schema `app`，并把 `app` 放在 `search_path` 首位，
既避免建表冲突，也保证运行期同名业务表优先于系统视图。

用法：
    python scripts/verify/kingbase_migration_loader.py \
        --migration-dir whale-backend/.../db/migration \
        --database bluewhale_auth_verify --user bw_verify --password *** \
        --ksql "D:/kingbase/Server/bin/ksql.exe"

转换产物默认写入 `.toolchains/tmp/kingbase-schema/<database>/`，便于复核。
"""

import argparse
import os
import re
import subprocess
import sys
from pathlib import Path

# 表选项尾：) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=... COMMENT='...';
TABLE_OPTION_TAIL = re.compile(
    r"\)\s*(?:ENGINE|DEFAULT\s+CHARSET|CHARSET|COLLATE|COMMENT)\s*=.*?;",
    re.IGNORECASE | re.DOTALL,
)

# SET @ddl := IF(@cond = 0, '<DDL>', 'SELECT 1');
DYNAMIC_DDL = re.compile(
    r"SET\s+@(\w+)\s*:?=\s*IF\s*\(\s*@(\w+)\s*=\s*0\s*,\s*'((?:[^']|'')*)'\s*,"
    r"\s*'(?:[^']|'')*'\s*\)\s*;",
    re.IGNORECASE | re.DOTALL,
)

# 其余 MySQL 会话变量（information_schema 守卫计数等），兼容 := 与 =
VAR_ASSIGN = re.compile(r"SET\s+@\w+\s*:?=\s*[^;]*;", re.IGNORECASE | re.DOTALL)

# PREPARE <name> FROM @var; EXECUTE <name>; DEALLOCATE PREPARE <name>;
GUARD_LINES = re.compile(
    r"(?im)^\s*(?:PREPARE\s+\w+\s+FROM\s+@\w+|EXECUTE\s+\w+|DEALLOCATE\s+PREPARE\s+\w+).*$",
)

# ADD COLUMN / MODIFY COLUMN 的 AFTER 排序子句
AFTER_CLAUSE = re.compile(r"\s+AFTER\s+`?[A-Za-z_][A-Za-z0-9_]*`?(?=\s*[,;)]|\s*$)", re.IGNORECASE)

# 语句锚定行首：避免命中注释里的示例文本（如 "-- 1) ALTER TABLE ADD COLUMN ..."）
ALTER_DROP_INDEX_ADD_UNIQUE = re.compile(
    r"(?m)^[ \t]*ALTER\s+TABLE\s+(`?[A-Za-z_][A-Za-z0-9_]*`?)\s+DROP\s+INDEX\s+(`?[A-Za-z_][A-Za-z0-9_]*`?)"
    r"\s*,\s*ADD\s+UNIQUE\s+KEY\s+(`?[A-Za-z_][A-Za-z0-9_]*`?)\s*\(([^)]*)\)\s*;",
    re.IGNORECASE,
)
ALTER_DROP_INDEX = re.compile(
    r"(?m)^[ \t]*ALTER\s+TABLE\s+(`?[A-Za-z_][A-Za-z0-9_]*`?)\s+DROP\s+INDEX\s+(`?[A-Za-z_][A-Za-z0-9_]*`?)\s*;",
    re.IGNORECASE,
)
ALTER_ADD_KEY = re.compile(
    r"(?m)^[ \t]*ALTER\s+TABLE\s+(`?[A-Za-z_][A-Za-z0-9_]*`?)\s+ADD\s+(UNIQUE\s+)?KEY\s+"
    r"(`?[A-Za-z_][A-Za-z0-9_]*`?)\s*\(([^)]*)\)\s*;",
    re.IGNORECASE,
)

# 多动作 ALTER 末尾的 ADD KEY：拆成独立的 CREATE INDEX
ALTER_ADD_KEY_INLINE = re.compile(
    r"(?m)^[ \t]*ALTER\s+TABLE\s+(`?[A-Za-z_][A-Za-z0-9_]*`?)((?:[^;])*?),\s*ADD\s+(UNIQUE\s+)?KEY\s+"
    r"(`?[A-Za-z_][A-Za-z0-9_]*`?)\s*\(([^)]*)\)\s*;",
    re.IGNORECASE | re.DOTALL,
)

# MySQL CONV(hex,16,10) 生成雪花外的主键：金仓无 CONV，改用 HASHTEXT 派生确定性 ID
MYSQL_CONV_ID = re.compile(
    r"CAST\(\s*CONV\(\s*SUBSTR\(\s*MD5\((.*?)\)\s*,\s*1\s*,\s*\d+\s*\)\s*,"
    r"\s*16\s*,\s*10\s*\)\s*AS\s+UNSIGNED\s*\)",
    re.IGNORECASE | re.DOTALL,
)

# MySQL JSON 函数：金仓 MySQL 模式未提供，按 jsonb 语义改写
CAST_AS_JSON = re.compile(
    r"CAST\s*\(\s*([A-Za-z_][\w.]*)\s+AS\s+JSON\s*\)", re.IGNORECASE)
JSON_CONTAINS_NESTED = re.compile(
    r"JSON_CONTAINS\s*\(\s*([\w.]+)\s*,\s*TO_JSONB\s*\(\s*([\w.]+)\s*\)\s*\)",
    re.IGNORECASE)
JSON_CONTAINS = re.compile(
    r"JSON_CONTAINS\s*\(\s*([\w.]+)\s*,\s*([\w.]+)\s*\)", re.IGNORECASE)
JSON_ARRAY_APPEND = re.compile(
    r"JSON_ARRAY_APPEND\s*\(\s*([\w.]+)\s*,\s*'\$'\s*,\s*([\w.]+)\s*\)",
    re.IGNORECASE)
JSON_ARRAY = re.compile(r"JSON_ARRAY\s*\(\s*([^()]*?)\s*\)", re.IGNORECASE)

# MySQL 多表 UPDATE：UPDATE a x JOIN b y ON ... SET ... WHERE ...;
UPDATE_JOIN = re.compile(
    r"UPDATE\s+([A-Za-z_]\w*)\s+([A-Za-z_]\w*)\s+JOIN\s+([A-Za-z_]\w*)\s+([A-Za-z_]\w*)"
    r"\s+ON\s+(.*?)\s+SET\s+(.*?)\s+WHERE\s+(.*?);",
    re.IGNORECASE | re.DOTALL,
)

# 金仓保留字列名（如 level）需反引号引用；仅匹配列定义行，避免误伤字符串
RESERVED_COLUMN_DEF = re.compile(
    r"(?mi)^(\s*)(level)(\s+)(?=(?:VARCHAR|BIGINT|INT|TINYINT|SMALLINT|DATETIME|"
    r"DECIMAL|TEXT|JSON|CHAR|BOOLEAN|TIMESTAMP|DATE|DOUBLE|FLOAT|NUMERIC)\b)",
)

# 迁移脚本在空库按版本顺序执行，但 V1 基线已折叠部分增量列：统一改为幂等 DDL
ADD_COLUMN_IDEMPOTENT = re.compile(
    r"\bADD\s+COLUMN\s+(?!IF\s+NOT\s+EXISTS)", re.IGNORECASE)
CREATE_INDEX_IDEMPOTENT = re.compile(
    r"\bCREATE\s+(UNIQUE\s+)?INDEX\s+(?!IF\s+NOT\s+EXISTS)", re.IGNORECASE)

VERSION_PATTERN = re.compile(r"^V(\d+)__.*\.sql$", re.IGNORECASE)


def translate(sql: str) -> str:
    """把单个 MySQL 迁移文件转换为金仓 MySQL 兼容模式可执行脚本。"""
    sql = sql.replace("\r\n", "\n").lstrip("\ufeff")

    # 1. 动态 DDL 守卫：提取真实 DDL，丢弃 information_schema 判断
    def _emit_ddl(match: re.Match) -> str:
        # group(3) 为 IF 条件里的真实 DDL 字符串
        ddl = match.group(3).replace("''", "'").strip()
        return ddl + ";\n"

    sql = DYNAMIC_DDL.sub(_emit_ddl, sql)
    sql = VAR_ASSIGN.sub("", sql)
    sql = GUARD_LINES.sub("", sql)

    # 2. 表选项尾
    sql = TABLE_OPTION_TAIL.sub(");", sql)

    # 3. MySQL 专有函数：CONV 十六进制转十进制主键
    sql = MYSQL_CONV_ID.sub(lambda m: f"ABS(HASHTEXT({m.group(1).strip()}))", sql)

    # 3.1 JSON 函数按 jsonb 语义改写
    sql = CAST_AS_JSON.sub(lambda m: f"TO_JSONB({m.group(1)})", sql)
    sql = JSON_CONTAINS_NESTED.sub(
        lambda m: f"(({m.group(1)})::jsonb @> TO_JSONB({m.group(2)}))", sql)
    sql = JSON_CONTAINS.sub(
        lambda m: f"(({m.group(1)})::jsonb @> TO_JSONB({m.group(2)}))", sql)
    sql = JSON_ARRAY_APPEND.sub(
        lambda m: f"((({m.group(1)})::jsonb || TO_JSONB({m.group(2)}))::text)", sql)
    sql = JSON_ARRAY.sub(lambda m: f"(JSONB_BUILD_ARRAY({m.group(1)})::text)", sql)

    # 3.2 多表 UPDATE 改写为 UPDATE ... FROM
    sql = UPDATE_JOIN.sub(
        lambda m: (f"UPDATE {m.group(1)} {m.group(2)} SET {m.group(6)} "
                   f"FROM {m.group(3)} {m.group(4)} "
                   f"WHERE ({m.group(5)}) AND ({m.group(7)});"), sql)

    # 4. AFTER 物理排序
    sql = AFTER_CLAUSE.sub("", sql)

    # 4. 索引语句改写
    sql = ALTER_DROP_INDEX_ADD_UNIQUE.sub(
        lambda m: (
            f"ALTER TABLE {m.group(1)} DROP CONSTRAINT {m.group(2)};\n"
            f"CREATE UNIQUE INDEX {m.group(3)} ON {m.group(1)} ({m.group(4)});"
        ),
        sql,
    )
    sql = ALTER_DROP_INDEX.sub(
        lambda m: f"ALTER TABLE {m.group(1)} DROP CONSTRAINT {m.group(2)};", sql
    )
    sql = ALTER_ADD_KEY_INLINE.sub(
        lambda m: (
            f"ALTER TABLE {m.group(1)}{m.group(2)};\n"
            f"CREATE {'UNIQUE ' if m.group(3) else ''}INDEX {m.group(4)} "
            f"ON {m.group(1)} ({m.group(5)});"
        ),
        sql,
    )
    sql = ALTER_ADD_KEY.sub(
        lambda m: (
            f"CREATE {'UNIQUE ' if m.group(2) else ''}INDEX {m.group(3)} "
            f"ON {m.group(1)} ({m.group(4)});"
        ),
        sql,
    )

    # 5. 保留字列名加反引号（金仓 level 为保留字）
    sql = RESERVED_COLUMN_DEF.sub(lambda m: f"{m.group(1)}`{m.group(2)}`{m.group(3)}", sql)

    # 6. 幂等化：V1 基线可能已折叠后续增量的列/索引
    sql = ADD_COLUMN_IDEMPOTENT.sub("ADD COLUMN IF NOT EXISTS ", sql)
    sql = CREATE_INDEX_IDEMPOTENT.sub(
        lambda m: f"CREATE {m.group(1) or ''}INDEX IF NOT EXISTS ", sql)

    # 6. 连续空行收敛
    return re.sub(r"\n{3,}", "\n\n", sql).strip() + "\n"


def load_files(migration_dir: Path):
    files = []
    for path in migration_dir.iterdir():
        match = VERSION_PATTERN.match(path.name)
        if match:
            files.append((int(match.group(1)), path))
    return [path for _, path in sorted(files)]


def _decode(payload: bytes) -> str:
    """ksql 控制台消息在不同终端下可能是 UTF-8 或 GBK，按序尝试解码。"""
    for encoding in ("utf-8", "gbk"):
        try:
            return payload.decode(encoding)
        except UnicodeDecodeError:
            continue
    return payload.decode("utf-8", errors="replace")


def run_ksql(ksql: str, host: str, port: int, user: str, password: str,
             database: str, script: Path) -> subprocess.CompletedProcess:
    env = os.environ.copy()
    env["KINGBASE_PASSWORD"] = password
    command = [
        ksql, "-h", host, "-p", str(port), "-U", user, "-d", database,
        "-v", "ON_ERROR_STOP=1", "-f", str(script),
    ]
    result = subprocess.run(command, capture_output=True, env=env)
    result.stdout = _decode(result.stdout)
    result.stderr = _decode(result.stderr)
    return result


def main() -> int:
    parser = argparse.ArgumentParser(description="KingbaseES 迁移加载器")
    parser.add_argument("--migration-dir", required=True)
    parser.add_argument("--database", required=True)
    parser.add_argument("--user", required=True)
    parser.add_argument("--password", required=True)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=54321)
    parser.add_argument("--ksql", default=os.environ.get(
        "KINGBASE_KSQL", r"D:\kingbase\Server\bin\ksql.exe"))
    parser.add_argument("--schema", default="app",
                        help="业务表所在 schema，默认 app（避免与 sys_* 系统视图同名）")
    parser.add_argument("--output-dir", default=None)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    migration_dir = Path(args.migration_dir)
    if not migration_dir.is_dir():
        print(f"迁移目录不存在: {migration_dir}", file=sys.stderr)
        return 2

    output_dir = Path(args.output_dir) if args.output_dir else (
        Path(".toolchains/tmp/kingbase-schema") / args.database)
    output_dir.mkdir(parents=True, exist_ok=True)

    files = load_files(migration_dir)
    if not files:
        print(f"未找到 V*.sql: {migration_dir}", file=sys.stderr)
        return 2

    header = (
        "SET client_encoding TO 'UTF8';\n"
        f"CREATE SCHEMA IF NOT EXISTS {args.schema};\n"
        f"SET search_path TO {args.schema}, sys_catalog, public;\n"
    )
    print(f"共 {len(files)} 个迁移文件，输出到 {output_dir}")
    for path in files:
        translated = translate(path.read_text(encoding="utf-8"))
        target = output_dir / path.name
        target.write_text(header + translated, encoding="utf-8")
        if args.dry_run:
            print(f"DRY  {path.name}")
            continue
        result = run_ksql(args.ksql, args.host, args.port, args.user,
                          args.password, args.database, target.resolve())
        if result.returncode != 0:
            print(f"FAIL {path.name}", file=sys.stderr)
            print(result.stdout[-2000:], file=sys.stderr)
            print(result.stderr[-2000:], file=sys.stderr)
            return 1
        print(f"OK   {path.name}")

    print(f"DONE {len(files)} 个迁移已应用到 {args.database}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

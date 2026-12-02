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

# SET @ddl := IF(<cond>, '<DDL>', '<skip>'); 条件可为 = 0、> 0 AND ... 等
DYNAMIC_DDL = re.compile(
    r"SET\s+@(\w+)\s*:?=\s*IF\s*\(\s*(.+?)\s*,\s*'((?:[^']|'')*)'\s*,"
    r"\s*'(?:[^']|'')*'\s*\)\s*;",
    re.IGNORECASE | re.DOTALL,
)

# SET @ddl := ( SELECT IF(<cond>, '<DDL>', '<skip>') FROM information_schema... );
DYNAMIC_DDL_SELECT = re.compile(
    r"SET\s+@\w+\s*:?=\s*\(\s*SELECT\s+IF\s*\(\s*(.+?)\s*,\s*'((?:[^']|'')*)'\s*,"
    r"\s*'(?:[^']|'')*'\s*\)[^;]*;\s*",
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
    r"(?m)^[ \t]*ALTER\s+TABLE\s+(`?[A-Za-z_][A-Za-z0-9_]*`?)\s+ADD\s+(UNIQUE\s+)?(?:KEY|INDEX)\s+"
    r"(`?[A-Za-z_][A-Za-z0-9_]*`?)\s*\(([^)]*)\)\s*;",
    re.IGNORECASE,
)

# 多动作 ALTER 末尾的 ADD KEY/INDEX：拆成独立的 CREATE INDEX
ALTER_ADD_KEY_INLINE = re.compile(
    r"(?m)^[ \t]*ALTER\s+TABLE\s+(`?[A-Za-z_][A-Za-z0-9_]*`?)((?:[^;])*?),\s*ADD\s+(UNIQUE\s+)?(?:KEY|INDEX)\s+"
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

# MySQL 常用字符串/主键函数：金仓按 PostgreSQL 语义改写
LOCATE_FUNC = re.compile(
    r"LOCATE\s*\(\s*('(?:[^']|'')*'|[^,()]+?)\s*,\s*([^(),]+?)\s*\)", re.IGNORECASE)
SUBSTRING_INDEX_FUNC = re.compile(
    r"SUBSTRING_INDEX\s*\(\s*([^,]+?)\s*,\s*'([^']*)'\s*,\s*(\d+)\s*\)",
    re.IGNORECASE)
UUID_SHORT_FUNC = re.compile(r"UUID_SHORT\s*\(\s*\)", re.IGNORECASE)

# 金仓保留字列名（level/online 等）需反引号引用；仅匹配列定义行，避免误伤字符串
RESERVED_COLUMN_DEF = re.compile(
    r"(?mi)^(\s*)(level|online)(\s+)(?=(?:VARCHAR|BIGINT|INT|TINYINT|SMALLINT|DATETIME|"
    r"DECIMAL|TEXT|JSON|CHAR|BOOLEAN|TIMESTAMP|DATE|DOUBLE|FLOAT|NUMERIC)\b)",
)

# 种子数据 INSERT 的列清单同样含保留字（如 level/online），需逐个引用
INSERT_COLUMNS = re.compile(
    r"(?is)\bINSERT\s+(?:IGNORE\s+)?INTO\s+[`\w.]+\s*\(([^)]*)\)")
BARE_RESERVED = re.compile(r"(?<![`\w])(level|online)(?![`\w])", re.IGNORECASE)

# MySQL 全文/空间索引在金仓无对应实现：整段移除（搜索仍可走扫描/应用层）
FULLTEXT_INLINE = re.compile(
    r"(?is),?\s*(?:FULLTEXT|SPATIAL)\s+(?:KEY|INDEX)\s+`?[A-Za-z_]\w*`?\s*"
    r"\([^)]*\)(?:\s+WITH\s+PARSER\s+\w+)?")
FULLTEXT_ALTER = re.compile(
    r"(?im)^[ \t]*ALTER\s+TABLE\s+\S+\s+ADD\s+(?:FULLTEXT|SPATIAL)\s+(?:KEY|INDEX)\s+"
    r"`?[A-Za-z_]\w*`?\s*\([^)]*\)(?:\s+WITH\s+PARSER\s+\w+)?\s*;")

# 迁移脚本在空库按版本顺序执行，但 V1 基线已折叠部分增量列：统一改为幂等 DDL
ADD_COLUMN_IDEMPOTENT = re.compile(
    r"\bADD\s+COLUMN\s+(?!IF\s+NOT\s+EXISTS)", re.IGNORECASE)
CREATE_INDEX_IDEMPOTENT = re.compile(
    r"\bCREATE\s+(UNIQUE\s+)?INDEX\s+(?!IF\s+NOT\s+EXISTS)", re.IGNORECASE)

VERSION_PATTERN = re.compile(r"^V(\d+)__.*\.sql$", re.IGNORECASE)


def _drop_index_sql(table: str, index: str) -> str:
    """生成幂等的索引删除：先按约束删（唯一键），再按索引删（普通 KEY），均容忍不存在。"""
    return (
        "DO $bw$\nBEGIN\n"
        f"    ALTER TABLE {table} DROP CONSTRAINT IF EXISTS {index};\n"
        "EXCEPTION WHEN others THEN NULL;\nEND $bw$;\n"
        "DO $bw$\nBEGIN\n"
        f"    DROP INDEX IF EXISTS {index};\n"
        "EXCEPTION WHEN others THEN NULL;\nEND $bw$;\n"
    )


# MySQL 索引前缀长度（如 bind_key(64)）在金仓不支持，按列名保留
INDEX_PREFIX_LENGTH = re.compile(r"([A-Za-z_]\w*)\s*\(\s*\d+\s*\)")
INDEX_HEAD = re.compile(
    r"(?i)\b(?:UNIQUE\s+)?(?:KEY|INDEX)\s+`?[A-Za-z_]\w*`?\s*\(")
CREATE_INDEX_HEAD = re.compile(
    r"(?i)\bCREATE\s+(?:UNIQUE\s+)?INDEX\s+`?[A-Za-z_]\w*`?\s+ON\s+[`\w.]+\s*\(")


def _strip_index_prefix_lengths(sql: str) -> str:
    """去掉索引列上的 MySQL 前缀长度（KEY idx (col(64)) -> KEY idx (col)）。"""
    pieces = []
    pos = 0
    heads = sorted(
        list(INDEX_HEAD.finditer(sql)) + list(CREATE_INDEX_HEAD.finditer(sql)),
        key=lambda match: match.start())
    for head in heads:
        start = head.end()
        if start < pos:
            continue
        depth = 1
        i = start
        while i < len(sql) and depth > 0:
            if sql[i] == "(":
                depth += 1
            elif sql[i] == ")":
                depth -= 1
            i += 1
        if depth != 0:
            continue
        pieces.append(sql[pos:start])
        inner = INDEX_PREFIX_LENGTH.sub(r"\1", sql[start:i - 1])
        pieces.append(BARE_RESERVED.sub(r"`\1`", inner))
        pos = i - 1
    pieces.append(sql[pos:])
    return "".join(pieces)


def translate(sql: str) -> str:
    """把单个 MySQL 迁移文件转换为金仓 MySQL 兼容模式可执行脚本。"""
    sql = sql.replace("\r\n", "\n").lstrip("\ufeff")

    # 1. 动态 DDL 守卫：提取真实 DDL，丢弃 information_schema 判断
    sql = DYNAMIC_DDL_SELECT.sub(
        lambda m: m.group(2).replace("''", "'").strip() + ";\n", sql)
    sql = DYNAMIC_DDL.sub(
        lambda m: m.group(3).replace("''", "'").strip() + ";\n", sql)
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

    # 3.3 MySQL 字符串/主键函数按金仓语义改写
    sql = LOCATE_FUNC.sub(
        lambda m: f"strpos({m.group(2).strip()}, {m.group(1).strip()})", sql)
    sql = SUBSTRING_INDEX_FUNC.sub(
        lambda m: f"split_part({m.group(1).strip()}, '{m.group(2)}', {m.group(3)})", sql)
    sql = UUID_SHORT_FUNC.sub(
        "ABS(HASHTEXT(clock_timestamp()::text || random()::text))", sql)

    # 4. AFTER 物理排序
    sql = AFTER_CLAUSE.sub("", sql)

    # 4.0 全文/空间索引（含 WITH PARSER ngram）金仓无对应实现，整段移除
    sql = FULLTEXT_ALTER.sub("", sql)
    sql = FULLTEXT_INLINE.sub("", sql)

    # 4.1 索引前缀长度（MySQL 专用）去掉，保留列名
    sql = _strip_index_prefix_lengths(sql)

    # 4. 索引语句改写
    sql = ALTER_DROP_INDEX_ADD_UNIQUE.sub(
        lambda m: (
            f"{_drop_index_sql(m.group(1), m.group(2))}\n"
            f"CREATE UNIQUE INDEX {m.group(3)} ON {m.group(1)} ({m.group(4)});"
        ),
        sql,
    )
    sql = ALTER_DROP_INDEX.sub(
        lambda m: _drop_index_sql(m.group(1), m.group(2)), sql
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

    def _quote_insert_cols(match: re.Match) -> str:
        cols = BARE_RESERVED.sub(r"`\1`", match.group(1))
        return (match.string[match.start():match.start(1)]
                + cols + match.string[match.end(1):match.end()])

    sql = INSERT_COLUMNS.sub(_quote_insert_cols, sql)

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

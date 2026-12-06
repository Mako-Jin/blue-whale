#!/usr/bin/env node
/**
 * 3D 城技术债门禁（只减不增）。
 *
 * <p>城里的核心场景（city.ts 等）长期带着 @ts-nocheck / eslint-disable，
 * 类型检查与 lint 的绿灯并不覆盖它们。直接要求一次拆完不现实，但至少要保证
 * 「债不再增长」：新增豁免、单文件继续变长都必须在这里失败。</p>
 *
 * <p>收缩基线：`node scripts/check-world-debt.mjs --update`。
 * 新增豁免不得靠 --update 绕过，必须人工评审后在 diff 里体现。</p>
 *
 * 用法：node scripts/check-world-debt.mjs [--update]
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const APP = 'whale-frontend/platform-apps/whale-world';
const SRC = path.join(ROOT, APP, 'src');
const BASELINE_FILE = path.join(ROOT, 'scripts/world-debt-baseline.json');
const DEFAULT_MAX_LINES = 2000;

const update = process.argv.includes('--update');

/** 递归列出源文件（绝对路径）。 */
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const abs = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(abs) : [abs];
  });
}

const rows = walk(SRC)
  .filter((abs) => /\.(ts|tsx)$/.test(abs))
  .map((abs) => path.relative(ROOT, abs).split(path.sep).join('/'))
  .sort()
  .map((rel) => {
    const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    return {
      file: rel,
      lines: text.split('\n').length,
      /* 只认**指令本身**（行首的 `// @ts-nocheck` 或 `/* @ts-nocheck *\/`）。
         按整文件搜索会把正文里"移除了 @ts-nocheck"这类说明也算成豁免——
         city-hud.ts / walk-marker.ts 就是这么被误报的，误报会逼人把注释写含糊。 */
      tsNocheck: /^[ \t]*(?:\/\/|\/\*+)[ \t]*@ts-nocheck\b/m.test(text),
      eslintDisable: /^\s*\/\*\s*eslint-disable\s*\*\/\s*$/m.test(text),
    };
  });

if (update) {
  const baseline = {
    note: '3D 城技术债基线（只减不增）：增长须评审；清理后用 --update 收缩',
    maxLines: Object.fromEntries(
      rows.filter((r) => r.lines > DEFAULT_MAX_LINES).map((r) => [r.file, r.lines]),
    ),
    tsNocheck: rows.filter((r) => r.tsNocheck).map((r) => r.file),
    eslintDisable: rows.filter((r) => r.eslintDisable).map((r) => r.file),
  };
  fs.writeFileSync(BASELINE_FILE, `${JSON.stringify(baseline, null, 2)}\n`, 'utf8');
  console.log(`已更新 ${path.relative(ROOT, BASELINE_FILE).split(path.sep).join('/')}`);
  process.exit(0);
}

if (!fs.existsSync(BASELINE_FILE)) {
  console.error(`缺少基线文件：${path.relative(ROOT, BASELINE_FILE)}（先运行 --update 生成）`);
  process.exit(1);
}
const baseline = JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf8'));
const problems = [];

for (const row of rows) {
  const rel = path.relative(APP, row.file).split(path.sep).join('/');
  if (row.tsNocheck && !baseline.tsNocheck.includes(row.file)) {
    problems.push(`新增 @ts-nocheck：${rel}（须先评审，不得直接 --update）`);
  }
  if (row.eslintDisable && !baseline.eslintDisable.includes(row.file)) {
    problems.push(`新增文件级 eslint-disable：${rel}（须先评审，不得直接 --update）`);
  }
  const limit = baseline.maxLines[row.file] ?? DEFAULT_MAX_LINES;
  if (row.lines > limit) {
    problems.push(`行数增长：${rel} ${row.lines} > ${limit}（拆分而不是继续堆）`);
  }
}

for (const rel of baseline.tsNocheck) {
  const row = rows.find((r) => r.file === rel);
  if (!row || !row.tsNocheck) {
    problems.push(`基线中的 @ts-nocheck 已清理：${rel}，请运行 --update 收缩基线`);
  }
}
for (const rel of baseline.eslintDisable) {
  const row = rows.find((r) => r.file === rel);
  if (!row || !row.eslintDisable) {
    problems.push(`基线中的 eslint-disable 已清理：${rel}，请运行 --update 收缩基线`);
  }
}

const top = [...rows].sort((a, b) => b.lines - a.lines).slice(0, 8);
console.log('3D 城技术债快照：');
for (const row of top) {
  const tags = [
    row.tsNocheck ? '[ts-nocheck]' : '',
    row.eslintDisable ? '[eslint-disable]' : '',
  ].filter(Boolean).join(' ');
  console.log(`  ${String(row.lines).padStart(5)} 行  ${path.relative(APP, row.file).split(path.sep).join('/')} ${tags}`.trimEnd());
}

if (problems.length > 0) {
  console.error('\nFAIL：3D 城技术债出现增长');
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

console.log(
  `\nPASS：@ts-nocheck ${baseline.tsNocheck.length} 个，`
  + `文件级 eslint-disable ${baseline.eslintDisable.length} 个，`
  + `超过 ${DEFAULT_MAX_LINES} 行的文件 ${Object.keys(baseline.maxLines).length} 个，均未增长`,
);

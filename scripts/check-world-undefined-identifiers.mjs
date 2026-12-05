#!/usr/bin/env node
/**
 * 门禁：`@ts-nocheck` 大文件里的「未定义标识符」。
 *
 * <p>为什么需要这道门禁：`city.ts` 头顶是 `// @ts-nocheck` + `/* eslint-disable *\/`，
 * 整个文件对 tsc 与 eslint 都是黑箱。抽离模块时最容易犯的错是**顺手删掉了不相干的
 * import**（例如批量整段替换把夹在中间的 `uiLang` 一起删了），此时：</p>
 *
 * <ul>
 *   <li>`tsc -b` 绿——文件被 `@ts-nocheck` 跳过；</li>
 *   <li>`eslint` 绿——文件级 `eslint-disable`；</li>
 *   <li>构建绿、`pageerror` 为 0——运行时 ReferenceError 被 React 错误边界吞成 console.error。</li>
 * </ul>
 *
 * <p>症状只剩「某块界面不出现」，要靠跑真页面才看得见。本门禁把 `@ts-nocheck`
 * 临时剥掉，只挑 **TS2304（Cannot find name）** 与 **TS2552 / TS2305（导入了不存在的成员）**，
 * 这几类是纯粹的「符号不存在」，与缺少类型标注无关——所以即使文件没有完整类型也能报准。</p>
 *
 * <p>另外带一道**棘轮**：文件剥壳后的「语义诊断总数」记在
 * `scripts/world-undefined-baseline.json`，只许减不许增。原因是没有完整类型标注时，
 * 327 条类型诊断无法一次清零，但「抽模块时又漏了 import / 改掉了类型」这类改动会把
 * 数字推高——它本身不报错，却让后续真出符号缺失时更难分辨。清理掉一批后用
 * `--update` 收缩基线。</p>
 *
 * <p>用法：`node scripts/check-world-undefined-identifiers.mjs [--verbose] [--update]`。
 * 退出码 1 表示存在未定义标识符 / 语义诊断比基线多 / 基线缺失（CI 直接判红）；
 * 扫描对象为 0 时同样退出 1（门禁不得空转）。</p>
 */

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const APP = resolve(ROOT, 'whale-frontend/platform-apps/whale-world');
const TSCONFIG = resolve(APP, 'tsconfig.json');
const VERBOSE = process.argv.includes('--verbose');
const UPDATE = process.argv.includes('--update');
const BASELINE = resolve(ROOT, 'scripts/world-undefined-baseline.json');

// typescript 装在前端工作区里（scripts/ 下没有 node_modules），从 app 目录解析
const requireFromApp = createRequire(resolve(APP, 'noop.js'));
let ts;
try {
  ts = requireFromApp('typescript');
} catch {
  console.error('[undefined-id] 找不到 typescript（需先在 whale-frontend 安装依赖）');
  process.exit(1);
}

/** 需要检查的目标：带 @ts-nocheck 的源码文件（当前只有 city.ts）。 */
const TARGET = resolve(APP, 'src/world/city.ts');

/** 只挑「符号不存在」类诊断，忽略类型标注缺失带来的噪声。 */
const CODES = new Map([
  [2304, 'Cannot find name'],
  [2552, 'Cannot find name, did you mean'],
  [2305, 'Module has no exported member'],
  [2724, "has no exported member named"],
]);

if (!existsSync(TARGET)) {
  console.error(`[undefined-id] 扫描对象不存在：${relative(ROOT, TARGET)}`);
  process.exit(1);
}

const raw = readFileSync(TARGET, 'utf8');
if (!/^\s*\/\/\s*@ts-nocheck/m.test(raw)) {
  // 没有 @ts-nocheck 就没必要跑：文件已被 tsc 全量检查，这道门禁是空转的。
  // 空转必须判红——否则将来谁把 nocheck 去掉、又有人加回来，门禁会静默失效。
  console.error(
    `[undefined-id] ${relative(ROOT, TARGET)} 里没有 @ts-nocheck，` +
      '本门禁已失去检查对象。请检查该文件是否已被 tsc 全量覆盖，并同步删除本门禁。',
  );
  process.exit(1);
}

const config = ts.getParsedCommandLineOfConfigFile(
  TSCONFIG,
  {},
  {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (d) => {
      console.error(ts.flattenDiagnosticMessageText(d.messageText, '\n'));
      process.exit(1);
    },
  },
);
if (!config) {
  console.error('[undefined-id] 读取 tsconfig 失败');
  process.exit(1);
}

// 剥壳：把 `// @ts-nocheck` 换成等长（行号不变）的普通注释
const stripped = raw.replace(/^(\s*)\/\/\s*@ts-nocheck/m, '$1// ts-nocheck stripped by gate');

const host = ts.createCompilerHost(config.options, true);
const originalGetSourceFile = host.getSourceFile.bind(host);
host.getSourceFile = (fileName, languageVersion, onError, shouldCreate) => {
  if (resolve(fileName) === TARGET) {
    return ts.createSourceFile(fileName, stripped, languageVersion, true);
  }
  return originalGetSourceFile(fileName, languageVersion, onError, shouldCreate);
};
// 只检查目标文件本身，别去管整个工程的类型错误
host.getSourceFileByPath = undefined;

// 全局声明（如 world-globals.d.ts 里给 `window.__bww*` 的索引签名）不是 import 进来的，
// 必须和 tsc 一样作为 rootNames 参与，否则剥壳后的检查会比真实编译更严、误报一片。
const GLOBALS = config.fileNames.filter((f) => f.endsWith('.d.ts'));

const program = ts.createProgram({
  rootNames: [TARGET, ...GLOBALS],
  options: { ...config.options, noEmit: true, skipLibCheck: true },
  host,
});

const semantic = program.getSemanticDiagnostics();
const hits = semantic.filter((d) => CODES.has(d.code));

if (hits.length > 0) {
  console.error(
    `[undefined-id] FAIL — ${relative(ROOT, TARGET)} 存在 ${hits.length} 处未定义标识符：\n`,
  );
  for (const d of hits) {
    const { line, character } = d.file
      ? d.file.getLineAndCharacterOfPosition(d.start ?? 0)
      : { line: 0, character: 0 };
    const text = d.file ? d.file.text.split('\n')[line]?.trim().slice(0, 120) : '';
    console.error(`  ${relative(ROOT, d.file?.fileName ?? TARGET)}:${line + 1}:${character + 1}`);
    console.error(`    ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`);
    if (VERBOSE && text) console.error(`    | ${text}`);
  }
  console.error(
    '\n这类错误在 @ts-nocheck + eslint-disable 文件里不会让任何静态检查变红，' +
      '只会在运行时把整块界面吞掉。请补回 import / 声明。',
  );
  process.exit(1);
}

// ——— 棘轮：语义诊断总数只减不增 ———
// 剥壳后的语义诊断里混着大量「缺类型标注」的噪声，没法一次清零；但它们也不该增长。
// 抽模块时改坏 import / 声明未必立刻变成上面的符号缺失，往往先表现为诊断变多。
const REL = relative(ROOT, TARGET).split('\\').join('/');

let baseline = null;
if (existsSync(BASELINE)) {
  try {
    baseline = JSON.parse(readFileSync(BASELINE, 'utf8'));
  } catch (err) {
    console.error(`[undefined-id] FAIL — 无法解析基线 ${relative(ROOT, BASELINE)}：${err.message}`);
    process.exit(1);
  }
}

if (UPDATE) {
  const next = {
    note: '3D 城「@ts-nocheck 文件语义诊断数」棘轮基线（只减不增）：清理一批后用 --update 收缩',
    semanticDiagnostics: {
      ...(baseline?.semanticDiagnostics ?? {}),
      [REL]: semantic.length,
    },
  };
  writeFileSync(BASELINE, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  console.log(`[undefined-id] 基线已更新：${relative(ROOT, BASELINE)} → ${REL} = ${semantic.length}`);
  process.exit(0);
}

if (!baseline) {
  console.error(
    `[undefined-id] FAIL — 缺少棘轮基线 ${relative(ROOT, BASELINE)}。\n` +
      '先跑 `node scripts/check-world-undefined-identifiers.mjs --update` 记录当前诊断数并提交。',
  );
  process.exit(1);
}

const recorded = baseline.semanticDiagnostics?.[REL];
if (typeof recorded !== 'number') {
  console.error(
    `[undefined-id] FAIL — 基线里没有 ${REL} 的记录。\n` +
      '新增扫描对象时必须先 `--update` 把当前诊断数记下来并提交，否则棘轮等于不存在。',
  );
  process.exit(1);
}

if (semantic.length > recorded) {
  // CI 日志正文需管理员权限才能经 API 读取，这里额外发一条 annotation，
  // 让失败原因（诊断数 + 新增诊断码）能直接从 check-runs API 看到。
  const codeCounts = new Map();
  for (const d of semantic) codeCounts.set(d.code, (codeCounts.get(d.code) ?? 0) + 1);
  const summary = [...codeCounts].map(([code, n]) => `TS${code}x${n}`).join(',');
  console.error(
    `::error::[undefined-id] ${REL} 诊断 ${recorded}→${semantic.length}（基线文件 ${relative(ROOT, BASELINE)}；诊断码 ${summary}）`,
  );
  console.error(
    `[undefined-id] FAIL — ${REL} 语义诊断从 ${recorded} 涨到 ${semantic.length}` +
      `（+${semantic.length - recorded}）：\n`,
  );
  for (const d of semantic.slice(0, 15)) {
    const { line, character } = d.file
      ? d.file.getLineAndCharacterOfPosition(d.start ?? 0)
      : { line: 0, character: 0 };
    console.error(
      `  ${line + 1}:${character + 1} TS${d.code} ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`,
    );
  }
  if (semantic.length > 15) console.error(`  …… 其余 ${semantic.length - 15} 条略`);
  console.error(
    '\n该文件对 tsc / eslint 都是黑箱，诊断变多不会让任何检查变红。' +
      '请先修回本次改动带来的新诊断；确属必要（如新增功能需要新类型）才允许 --update。',
  );
  process.exit(1);
}

const shrink =
  semantic.length < recorded ? `（比基线少 ${recorded - semantic.length} 条，可用 --update 收缩）` : '';
console.log(
  `[undefined-id] PASS — ${REL} 剥离 @ts-nocheck 后无未定义标识符` +
    `（语义诊断 ${semantic.length} 条，均非符号缺失）${shrink}`,
);
process.exit(0);

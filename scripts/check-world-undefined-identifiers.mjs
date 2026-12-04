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
 * <p>用法：`node scripts/check-world-undefined-identifiers.mjs [--verbose]`。
 * 退出码 1 表示存在未定义标识符（CI 直接判红）；扫描对象为 0 时同样退出 1（门禁不得空转）。</p>
 */

import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const APP = resolve(ROOT, 'whale-frontend/platform-apps/whale-world');
const TSCONFIG = resolve(APP, 'tsconfig.json');
const VERBOSE = process.argv.includes('--verbose');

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

const program = ts.createProgram({
  rootNames: [TARGET],
  options: { ...config.options, noEmit: true, skipLibCheck: true },
  host,
});

const semantic = program.getSemanticDiagnostics();
const hits = semantic.filter((d) => CODES.has(d.code));

if (hits.length === 0) {
  console.log(
    `[undefined-id] PASS — ${relative(ROOT, TARGET)} 剥离 @ts-nocheck 后无未定义标识符` +
      `（语义诊断 ${semantic.length} 条，均非符号缺失）`,
  );
  process.exit(0);
}

console.error(`[undefined-id] FAIL — ${relative(ROOT, TARGET)} 存在 ${hits.length} 处未定义标识符：\n`);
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

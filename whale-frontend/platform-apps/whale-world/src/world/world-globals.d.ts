/* `?debug=1` 下挂到 window 的调试入口（真机排查与 e2e 共用），名字统一以 `__bww` 开头。
 * 用模板字面量索引签名一次性声明，避免逐个列五十多个字段——那样清单会比实现更早过期。
 * 值取 unknown：city.ts 里这些入口只做赋值，读取方是 e2e 的 .mjs，不需要类型约束。 */
interface Window {
  [key: `__bww${string}`]: unknown;
}

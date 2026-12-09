/**
 * GLB 三角面读取（P5.3 第十九片）。
 *
 * <p>为什么需要它：资产体积早有门禁（`performance-budget.test.ts` 逐文件卡 400KB），
 * 但**体积小不等于面数少**——`tree.glb` 只有 11.8KB，却有 429 面；620 株实例化之后
 * 是 266,000 面，占出生点视角的 36%。体积门禁对它一路放行，三角面预算却被它顶穿。</p>
 *
 * <p>所以这里把「面数」也变成可断言的数：只读 GLB 容器头与 JSON chunk（BIN chunk
 * 一个字节都不碰），按 accessor 的 count 求和——有索引读索引，无索引读 POSITION。
 * 实例化道具的账要按 **单件面数 × 实例数** 算，单看某一头都会看漏。</p>
 */

const MAGIC = 0x46546c67; // 'glTF'
const JSON_CHUNK = 0x4e4f534a; // 'JSON'

interface GlbJson {
  meshes?: Array<{
    primitives?: Array<{
      attributes?: Record<string, number>;
      indices?: number;
    }>;
  }>;
  accessors?: Array<{ count?: number }>;
  materials?: Array<{ name?: string }>;
}

/**
 * 取出 GLB 的 JSON chunk 并解析。
 *
 * @param bytes 整个 GLB 文件内容
 * @returns 解析后的 glTF JSON
 * @throws GLB 容器头/分块不合法时抛错（宁可让测试红，也不要静默返回 0）
 */
export function parseGlbJson(bytes: Uint8Array): GlbJson {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 20 || view.getUint32(0, true) !== MAGIC) {
    throw new Error('不是 GLB 容器（magic 不匹配）');
  }
  const jsonLength = view.getUint32(12, true);
  const jsonType = view.getUint32(16, true);
  if (jsonType !== JSON_CHUNK) {
    throw new Error('GLB 首个分块不是 JSON');
  }
  const text = new TextDecoder().decode(bytes.subarray(20, 20 + jsonLength));
  return JSON.parse(text) as GlbJson;
}

/**
 * 统计 GLB 的三角面总数（各 primitive 求和）。
 *
 * @param bytes 整个 GLB 文件内容
 * @returns 三角面数
 */
export function glbTriangleCount(bytes: Uint8Array): number {
  const json = parseGlbJson(bytes);
  return glbTrianglesOf(json);
}

/**
 * 从已解析的 glTF JSON 里求三角面总数。
 *
 * @param json glTF JSON
 * @returns 三角面数
 */
export function glbTrianglesOf(json: GlbJson): number {
  let tris = 0;
  for (const mesh of json.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      const accessor = prim.indices ?? prim.attributes?.POSITION;
      if (accessor === undefined) continue;
      const count = json.accessors?.[accessor]?.count ?? 0;
      tris += Math.floor(count / 3);
    }
  }
  return tris;
}

/**
 * GLB 里的材质名表（前端换装按材质名分组，名字变了会静默不换）。
 *
 * @param bytes 整个 GLB 文件内容
 * @returns 材质名数组
 */
export function glbMaterialNames(bytes: Uint8Array): string[] {
  return (parseGlbJson(bytes).materials ?? []).map((m) => m.name ?? '');
}

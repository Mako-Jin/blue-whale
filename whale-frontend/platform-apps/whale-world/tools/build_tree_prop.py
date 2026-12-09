#!/usr/bin/env python3
"""tree.glb 重出（P5.3 第十九片：实例化道具的「面数 × 实例数」预算）。

为什么需要这个工具
------------------
`tree.glb` 是 620 株行道树共用的 InstancedMesh 几何：**单件 429 面一点都不高**，
但 ×620 就是 **266,000 面**，占出生点视角 749,000 三角面的 **36%**——城中唯一
超过 20 万的单项（第二名 `static-palace` 是 40 座 GLB 殿宇合计 182,000）。性能
预算 `city.gate.trianglesMax = 600,000`，光树就把这条线顶穿了。

这个环境里没有 Blender（资产是早前在 Blender 里出的），所以降面不重跑建模
脚本，而是**按现有资产的实测参数重出几何**：外形参数（3 团冠的中心/半径、树干
5 环的锥度）都是从 `tree.glb` 顶点上量出来再写进 {@link CROWN_BLOBS} /
{@link TRUNK_RINGS} 的，材质、节点、场景结构原样保留（前端换装按**材质名**
`trunk` / `leaf` 分组，名字不能动）。

降了什么
--------
| 件 | 原 | 现 | 依据 |
|---|---|---|---|
| 树冠 3 团球 | 334 面（细分 2 级） | **240 面**（三团各 1 级 80） | 冠在 70 米处约 150 px 宽，1 级配平滑法线肉眼与原版难分；再降到 0 级（每团 20 面）实拍会「小一圈 + 见棱」——120 面那版已否掉 |
| 树干 | 56 面（5 环 6 边） | **32 面**（3 环 6 边） | 锥度逐环量过：5 环半径 0.50/0.33/0.25/0.20/0.16，3 环取 0.50/0.265/0.16 时最大偏差 1 cm，近景实拍无差 |
| 枝桩 3 根 | 39 面 | **0** | 实测 y 3.19–4.70，而冠底 4.53——整段埋在冠里，任何角度都看不见 |

合计 429 → **272 面/株**，620 株 266k → **169k**（−97k，占出生点总三角面 −13%）。
树冠不是不能再省：0 级那版能到 92 面/株（−172k），但近景实拍已经能看出棱与
「缩小一圈」，不值当——**三角面不是这局的瓶颈，DC 与填充率才是**（见
`docs/devlog/2026-12-09.md`）。

用法
----
    python tools/build_tree_prop.py                    # 就地重写 tree.glb
    python tools/build_tree_prop.py --out /tmp/t.glb   # 只出到临时路径（试参数）
    python tools/build_tree_prop.py --dry-run          # 只打面数，不写文件

纯标准库，不依赖 Blender / numpy：几何是普适的二十面体细分 + 六棱柱，写的是
glTF 2.0 二进制容器（JSON chunk + BIN chunk）。
"""

from __future__ import annotations

import argparse
import json
import math
import struct
import sys
from pathlib import Path

MODELS = Path(__file__).resolve().parents[1] / 'public' / 'assets' / 'models'
DEFAULT_SRC = MODELS / 'tree.glb'

# ---------------------------------------------------------------- 实测参数

#: 树冠 3 团球：(中心 x, y, z, 半径)。取自原资产顶点 k-means（k=3，最远点初始化，
#: 40 轮收敛）后的每团均值与平均半径；三团并集的外廓 x −3.1..3.2 / y 4.5..8.6
#: 与原资产逐位重合。
CROWN_BLOBS = (
    (-1.50, 6.06, 0.67, 1.61),
    (1.51, 6.07, 1.00, 1.71),
    (-0.19, 6.19, -1.76, 1.56),
)

#: 树干环：(y, 半径)。原资产 5 环（−0.24/0.50、1.10/0.33、2.45/0.25、3.55/0.20、
#: 4.30/0.16），压到 3 环后与原锥度的最大偏差 1 cm。
TRUNK_RINGS = ((-0.24, 0.500), (2.30, 0.265), (4.30, 0.160))

#: 树干棱数（与原资产一致：6）
TRUNK_SIDES = 6

#: 每团冠的细分级别：三团同取 1 级（各 80 面）。0 级是二十面体本体（20 面），
#: 近景实拍能看出明显的棱与「缩小一圈」的错觉；1 级配平滑法线在 70 米处已与原版
#: 肉眼难分。
CROWN_SUBDIV = (1, 1, 1)


# ---------------------------------------------------------------- 几何生成


def icosphere(subdiv: int) -> tuple[list[tuple[float, float, float]], list[tuple[int, int, int]]]:
    """单位二十面体球：返回 (顶点, 三角面)。顶点按位置去重（平滑法线才有意义）。"""
    t = (1.0 + math.sqrt(5.0)) / 2.0
    verts = [
        (-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0),
        (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t),
        (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1),
    ]
    faces = [
        (0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11),
        (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
        (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9),
        (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1),
    ]
    verts = [tuple(c / math.hypot(*v) for c in v) for v in verts]

    for _ in range(subdiv):
        cache: dict[tuple[int, int], int] = {}

        def mid(a: int, b: int) -> int:
            key = (a, b) if a < b else (b, a)
            hit = cache.get(key)
            if hit is not None:
                return hit
            pa, pb = verts[a], verts[b]
            p = tuple((pa[i] + pb[i]) / 2.0 for i in range(3))
            n = math.hypot(*p)
            verts.append(tuple(c / n for c in p))
            cache[key] = len(verts) - 1
            return cache[key]

        out = []
        for a, b, c in faces:
            ab, bc, ca = mid(a, b), mid(b, c), mid(c, a)
            out += [(a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca)]
        faces = out

    return [tuple(v) for v in verts], faces


def crown_geometry(subs: tuple[int, ...] = CROWN_SUBDIV) -> tuple[list, list, list]:
    """3 团冠：每团一个缩放/平移后的球，法线取「顶点 − 团心」的径向方向（平滑）。"""
    pos, nrm, tris = [], [], []
    for (cx, cy, cz, r), sub in zip(CROWN_BLOBS, subs):
        verts, faces = icosphere(sub)
        base = len(pos)
        for vx, vy, vz in verts:
            pos.append((cx + vx * r, cy + vy * r, cz + vz * r))
            nrm.append((vx, vy, vz))
        tris += [(a + base, b + base, c + base) for a, b, c in faces]
    return pos, nrm, tris


def trunk_geometry() -> tuple[list, list, list]:
    """树干：6 棱、给定环的锥柱。侧面法线取径向（绕圈平滑），上下盖取 ±Y。

    盖用环上顶点做三角扇——盖心不另加顶点，省 6 个顶点与 6 个面；上下盖分别埋在
    地面与冠里，法线不完美也看不见。
    """
    pos, nrm, tris = [], [], []
    ring_start = []
    for y, r in TRUNK_RINGS:
        ring_start.append(len(pos))
        for i in range(TRUNK_SIDES):
            a = 2.0 * math.pi * i / TRUNK_SIDES
            c, s = math.cos(a), math.sin(a)
            pos.append((c * r, y, s * r))
            nrm.append((c, 0.0, s))

    for k in range(len(TRUNK_RINGS) - 1):
        a0 = ring_start[k]
        b0 = ring_start[k + 1]
        for i in range(TRUNK_SIDES):
            j = (i + 1) % TRUNK_SIDES
            tris.append((a0 + i, a0 + j, b0 + j))
            tris.append((a0 + i, b0 + j, b0 + i))

    bottom = ring_start[0]
    top = ring_start[-1]
    for i in range(1, TRUNK_SIDES - 1):
        tris.append((bottom, bottom + i + 1, bottom + i))  # 朝下
        tris.append((top, top + i, top + i + 1))  # 朝上
    # 盖法线逐顶点就近取 ±Y（环上的顶点被侧面与盖共用，取平均方向即可）
    for i in range(TRUNK_SIDES):
        for ring, sign in ((bottom, -1.0), (top, 1.0)):
            x, y, z = nrm[ring + i]
            nrm[ring + i] = (x * 0.5, sign * 0.75, z * 0.5)
    return pos, nrm, tris


# ---------------------------------------------------------------- GLB 写出


def _accessor(blob: bytearray, views: list[dict], data: bytes, target: int) -> int:
    while len(blob) % 4:
        blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), 'target': target})
    blob += data
    return len(views) - 1


def write_glb(
    path: Path,
    materials: list[dict],
    crown: tuple[list, list, list],
    trunk: tuple[list, list, list],
) -> None:
    blob = bytearray()
    views: list[dict] = []
    accessors: list[dict] = []
    primitives = []

    for (pos, nrm, tris), material in ((trunk, 0), (crown, 1)):
        pv = _accessor(blob, views, b''.join(struct.pack('<3f', *p) for p in pos), 34962)
        accessors.append({
            'bufferView': pv,
            'componentType': 5126,
            'count': len(pos),
            'type': 'VEC3',
            'min': [min(p[i] for p in pos) for i in range(3)],
            'max': [max(p[i] for p in pos) for i in range(3)],
        })
        ipos = len(accessors) - 1
        nv = _accessor(blob, views, b''.join(struct.pack('<3f', *n) for n in nrm), 34962)
        accessors.append({'bufferView': nv, 'componentType': 5126, 'count': len(nrm), 'type': 'VEC3'})
        inv = len(accessors) - 1
        # 材质没有贴图，UV 恒 0：属性集合要和原资产一致（合并几何时按属性名对齐）
        uv = _accessor(blob, views, b''.join(struct.pack('<2f', 0.0, 0.0) for _ in pos), 34962)
        accessors.append({'bufferView': uv, 'componentType': 5126, 'count': len(pos), 'type': 'VEC2'})
        iuv = len(accessors) - 1
        index = _accessor(blob, views, b''.join(struct.pack('<3H', *t) for t in tris), 34963)
        accessors.append({
            'bufferView': index,
            'componentType': 5123,
            'count': len(tris) * 3,
            'type': 'SCALAR',
        })
        iidx = len(accessors) - 1
        primitives.append({
            'attributes': {'POSITION': ipos, 'NORMAL': inv, 'TEXCOORD_0': iuv},
            'indices': iidx,
            'material': material,
        })

    while len(blob) % 4:
        blob.append(0)

    gltf = {
        'asset': {'generator': 'blue-whale build_tree_prop.py', 'version': '2.0'},
        'scene': 0,
        'scenes': [{'name': 'Scene', 'nodes': [0]}],
        'nodes': [{'mesh': 0, 'name': 'tree'}],
        'materials': materials,
        'meshes': [{'name': 'tree', 'primitives': primitives}],
        'buffers': [{'byteLength': len(blob)}],
        'bufferViews': views,
        'accessors': accessors,
    }

    js = json.dumps(gltf, separators=(',', ':')).encode('utf-8')
    js += b' ' * ((4 - len(js) % 4) % 4)
    total = 12 + 8 + len(js) + 8 + len(blob)
    out = bytearray()
    out += struct.pack('<III', 0x46546C67, 2, total)
    out += struct.pack('<II', len(js), 0x4E4F534A) + js
    out += struct.pack('<II', len(blob), 0x004E4942) + bytes(blob)
    path.write_bytes(out)


def read_materials(path: Path) -> list[dict]:
    """只借原文材的 `materials`（前端按材质名分组，参数其实不用——保留是为了
    让 diff 只出现在几何上，材质色值不会被这个工具悄悄改掉）。"""
    data = path.read_bytes()
    if data[:4] != b'glTF':
        raise SystemExit(f'{path} 不是 GLB')
    jlen = struct.unpack_from('<I', data, 12)[0]
    gltf = json.loads(data[20:20 + jlen].decode('utf-8'))
    mats = gltf.get('materials')
    if not mats or [m.get('name') for m in mats] != ['trunk', 'leaf']:
        raise SystemExit('原资产材质表不是 [trunk, leaf]：换装按材质名分组，名字变了会静默不换')
    return mats


def tri_count(geo: tuple[list, list, list]) -> int:
    return len(geo[2])


def main() -> int:
    ap = argparse.ArgumentParser(description='重出 tree.glb（降面）')
    ap.add_argument('--src', type=Path, default=DEFAULT_SRC)
    ap.add_argument('--out', type=Path, default=None)
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument(
        '--crown-sub',
        default=','.join(str(s) for s in CROWN_SUBDIV),
        help='三团冠各自的细分级别，逗号分隔（默认 %(default)s）；调参对比用',
    )
    args = ap.parse_args()

    subs = tuple(int(s) for s in args.crown_sub.split(','))
    if len(subs) != len(CROWN_BLOBS):
        raise SystemExit(f'--crown-sub 需要 {len(CROWN_BLOBS)} 个数')
    crown = crown_geometry(subs)
    trunk = trunk_geometry()
    total = tri_count(crown) + tri_count(trunk)
    print(
        f'tree: 冠 {tri_count(crown)} 面（3 团 {subs}）+ 干 {tri_count(trunk)} 面'
        f'（{TRUNK_SIDES} 棱 {len(TRUNK_RINGS)} 环）= {total} 面/株'
    )
    if args.dry_run:
        return 0

    out = args.out or args.src
    write_glb(out, read_materials(args.src), crown, trunk)
    print(f'写出 {out}（{out.stat().st_size} 字节）')
    return 0


if __name__ == '__main__':
    sys.exit(main())

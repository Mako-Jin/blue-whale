# -*- coding: utf-8 -*-
# 外城门楼 Blender 建模（S9/P1，P9 城池化重做）
#
# 运行：/d/blender/blender.exe --background --python build_gate_tower.py -- <输出.glb> [roofHex]
#
# 与 city.ts buildGateTower（scale=1 档，四外城门）逐件同构，只换皮不换骨：
#   - 城台 20×9×4 @z10-14（坐在城墙 y=10 顶上）→ 殿身 → 两坡顶 → 正脊鸱吻
#   - 匾额（i18n 动态金字纹理）与檐下灯笼不建模，仍由程序化合批负责
#   - 坐标换算（bl→three，export_yup）：three=(x_b, z_b, -y_b)；
#     旋转：three rx=bl rx / three ry=bl rz / three rz=-bl ry
#   - 配色对齐 city.ts 门楼材质桶：wall 8b8478 / ashlar b9b09b / red 8f3a2c /
#     redDark 6b2a20 / wood 5d3a25 / gold c9a13a / roof 2f6b5f
#
# P9 重做：两坡顶加瓦垄（沿 X 等距，檐口起翘、两端垂脊）、城台女墙加垛口、
# 斗拱改四件组（栌斗/泥道拱/昂/令拱）、檐角加脊兽、正脊加脊筒与卷尾鸱吻。
# 材质仍 7 个（与 city.ts 门楼材质桶一一对应），DC 不变。
import bpy
import math
import sys
from math import cos, pi

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else 'gate-tower.glb'
ROOF_HEX = (argv[1] if len(argv) > 1 else '2f6b5f').lstrip('#')


def hex_rgb(h):
    return tuple(int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def mat(name, color, rough=0.85, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    return m


M_WALL = mat('wall', (0.545, 0.518, 0.471), 0.95)
M_ASH = mat('ashlar', (0.745, 0.712, 0.640), 0.9)
M_RED = mat('red', (0.561, 0.227, 0.173), 0.8)
M_REDD = mat('red_dark', (0.420, 0.165, 0.125), 0.85)
M_WOOD = mat('wood', (0.365, 0.227, 0.145), 0.9)
M_GOLD = mat('gold', (0.788, 0.631, 0.227), 0.45, 0.55)
M_ROOF = mat('roof', hex_rgb(ROOF_HEX), 0.45, 0.22)


def box(name, sx, sy, sz, x, y, z, material, rx=0.0, ry=0.0, rz=0.0):
    # Blender 5.2 坑：transform_apply 会把 location 烘进顶点（原点归零），
    # 之后再设 rotation_euler 变成绕世界原点转——这里绝不 apply。
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    o = bpy.context.active_object
    o.name = name
    o.scale = (sx, sy, sz)
    o.rotation_euler = (rx, ry, rz)
    o.data.materials.append(material)
    return o


def cyl(name, r, h, x, y, z, material, seg=10):
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=h, location=(x, y, z))
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(material)
    return o


def gable_roof(name, half_x, eave_y, eave_z, ridge_z, material,
               n_longs=13, u_levels=4, amp=0.15, ridge_h=0.17, corner_lift=0.28):
    """两坡顶：正脊在 y=0，两侧檐口 y=±eave_y。瓦垄沿 X 等距排布。

    与主殿庑殿顶同口径：瓦垄 1-cos 半圆、檐口起翘、两端 38% 抬成垂脊。
    两坡顶的「两端」是山墙方向（x=±half_x），所以起翘加在 x 两端。
    """
    verts, faces = [], []
    seg = 2 * n_longs
    for sign in (-1, 1):
        base = len(verts)
        for i in range(u_levels + 1):
            u = i / u_levels
            y = sign * eave_y * (1.0 - u)
            z0 = eave_z + (ridge_z - eave_z) * u
            for j in range(seg + 1):
                s = j / seg
                wave = 0.5 - 0.5 * cos(2 * pi * n_longs * s)
                bump = amp * (1.0 - u) * wave
                edge = ridge_h * (1.0 - u) if (j == 0 or j == seg) else 0.0
                c = max(0.0, abs(2.0 * s - 1.0) - 0.62) / 0.38
                corner = corner_lift * (1.0 - u) * (c ** 2.0)
                verts.append((-half_x + 2 * half_x * s, y, z0 + bump + edge + corner))
        for i in range(u_levels):
            for j in range(seg):
                a = base + i * (seg + 1) + j
                faces.append((a, a + 1, a + seg + 2, a + seg + 1))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    mesh.update()
    # 法线统一朝外上：两坡顶外法线必与 (0, sign*y, 0.6) 同向
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.faces.ensure_lookup_table()
    for f in bm.faces:
        c = f.calc_center_median()
        ref = (0.0, c.y, 0.6)
        if f.normal.x * ref[0] + f.normal.y * ref[1] + f.normal.z * ref[2] < 0:
            f.normal_flip()
    bm.to_mesh(mesh)
    bm.free()
    o = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(o)
    o.data.materials.append(material)
    return o


parts = []

# ---- 城台 + 挑檐整石 + 女墙 ----
parts.append(box('platform', 20, 9, 4, 0, 0, 12, M_WALL))
parts.append(box('cornice_low', 20.6, 9.6, 0.45, 0, 0, 10.1, M_ASH))
parts.append(box('cornice_top', 20.8, 9.8, 0.36, 0, 0, 14.05, M_ASH))
for sx in (-1, 1):
    parts.append(box(f'parapet_{sx}', 0.42, 9.6, 0.9, sx * 10, 0, 14.7, M_ASH))
    # 垛口：女墙顶部一排齿（原先是一条光板）
    for k in range(4):
        parts.append(box(f'crenel_{sx}_{k}', 0.52, 0.9, 0.52,
                         sx * 10, -3.6 + k * 2.4, 15.42, M_ASH))

# ---- 城楼：台明 + 填板墙 + 十二柱（4 角 + 4 檐中柱 + 4 山面）+ 柱础 ----
parts.append(box('tai_ming', 16, 10.4, 0.5, 0, 0, 14.35, M_ASH))
parts.append(box('hall_body', 14.4, 8.4, 4.9, 0, 0, 17.05, M_RED))
for cx in (-7, -2.6, 2.6, 7):
    for cy in (-4.55, 4.55):
        parts.append(box(f'colbase_{cx}_{cy}', 0.62, 0.62, 0.34, cx, cy, 14.77, M_ASH))
        parts.append(cyl(f'col_{cx}_{cy}', 0.25, 5.2, cx, cy, 17.2, M_REDD))
for cx in (-7, 7):
    for cy in (-2.4, 2.4):
        parts.append(box(f'colbase2_{cx}_{cy}', 0.62, 0.62, 0.34, cx, cy, 14.77, M_ASH))
        parts.append(cyl(f'col2_{cx}_{cy}', 0.25, 5.2, cx, cy, 17.2, M_REDD))

# ---- 板门与直棂窗（填板墙内外两面）----
for sy in (-1, 1):
    parts.append(box(f'door_{sy}', 3.6, 0.22, 3.4, 0, sy * 4.28, 16.5, M_WOOD))
    for wx in (-4.8, 4.8):
        parts.append(box(f'win_{wx}_{sy}', 2.2, 0.18, 1.6, wx, sy * 4.28, 17.5, M_WOOD))
        # 直棂三条：原先是一整块深板
        for k in (-1, 0, 1):
            parts.append(box(f'winbar_{wx}_{sy}_{k}', 0.10, 0.24, 1.6,
                             wx + k * 0.62, sy * 4.34, 17.5, M_WOOD))

# ---- 额枋 + 檐下斗拱（三件组：栌斗/泥道拱/昂）----
# 门楼额枋顶 20.4、檐口 20.95，只有 0.55 的净空——斗拱四件叠到 0.67 会从瓦面戳出来
# （第一版檐下一排金牙即此）。这里压到 0.44，宁扁不穿。
parts.append(box('e_fang', 15.2, 9.4, 0.6, 0, 0, 20.1, M_REDD))
for i in range(-6, 7):
    for sy in (-1, 1):
        gx, gy, gz = i * 1.1, sy * 4.9, 20.40
        parts.append(box(f'dg_lu_{i}_{sy}', 0.44, 0.40, 0.22, gx, gy, gz + 0.11, M_GOLD))
        parts.append(box(f'dg_ni_{i}_{sy}', 1.10, 0.30, 0.18, gx, gy, gz + 0.31, M_WOOD))
        parts.append(box(f'dg_ang_{i}_{sy}', 0.26, 0.66, 0.16, gx, gy * 1.06, gz + 0.47, M_GOLD))

# ---- 两坡瓦顶（檐口 17.6 @z20.95，正脊 @z22.95）+ 封檐板 ----
gable_roof('roof_tiled', 8.8, 5.42, 20.95, 22.95, M_ROOF, n_longs=13, u_levels=4)
for sy in (-1, 1):
    parts.append(box(f'fengyan_{sy}', 17.6, 0.30, 0.36, 0, sy * 5.42, 20.95, M_REDD))

# ---- 正脊（脊筒 + 脊瓦）+ 卷尾鸱吻 ----
parts.append(box('ridge', 17.8, 0.86, 0.56, 0, 0, 23.00, M_WOOD))
parts.append(box('ridge_tile', 18.0, 0.64, 0.28, 0, 0, 23.38, M_GOLD))
for sx in (-1, 1):
    bx = sx * 8.5
    parts.append(box(f'kiss_base_{sx}', 0.86, 0.78, 0.54, bx, 0, 23.64, M_GOLD))
    parts.append(box(f'kiss_body_{sx}', 0.76, 0.66, 0.94, bx - sx * 0.05, 0, 24.26, M_GOLD, ry=sx * 0.16))
    parts.append(box(f'kiss_tail_{sx}', 0.66, 0.58, 0.40, bx - sx * 0.26, 0, 24.70, M_GOLD, ry=sx * 0.72))

# ---- 檐角脊兽：四角各三只（往脊内收，贴住屋面，别从檐角探出去）----
for sx in (-1, 1):
    for sy in (-1, 1):
        for k in range(3):
            t = k * 0.38
            parts.append(box(f'beast_{sx}_{sy}_{k}', 0.26, 0.26, 0.38 - k * 0.06,
                             sx * (8.15 - t), sy * (4.95 - t), 21.02 + k * 0.06, M_GOLD))

tri = 0
for o in bpy.data.objects:
    if o.type == 'MESH':
        tri += sum(len(p.vertices) - 2 for p in o.data.polygons)
print(f'[build_gate_tower] objects={len(bpy.data.objects)} tris={tri}')
assert tri <= 8000, f'三角形数 {tri} 超预算 8000'


def merge_by_material():
    """按材质合并成 7 个对象：逐件 box 会让 GLB 里塞满节点（体积涨 4 倍）。"""
    groups = {}
    for o in list(bpy.data.objects):
        if o.type != 'MESH' or not o.data.materials:
            continue
        groups.setdefault(o.data.materials[0].name, []).append(o)
    for _, objs in groups.items():
        if len(objs) < 2:
            continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()


merge_by_material()
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True)
print(f'[build_gate_tower] exported -> {OUT}')

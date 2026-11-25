# 外城门楼 Blender 建模（S9/P1）
#
# 运行：/d/blender/blender.exe --background --python build_gate_tower.py -- <输出.glb> [roofHex]
#
# 与 city.ts buildGateTower（scale=1 档，四外城门）逐件同构，只换皮不换骨：
#   - 城台 20×4×9 @y10-14（坐在城墙 y=10 顶上）→ 殿身 → 两坡顶 → 正脊鸱吻
#   - 匾额（i18n 动态金字纹理）与檐下灯笼不建模，仍由程序化合批负责
#   - 坐标换算（bl→three，export_yup）：three=(x_b, z_b, -y_b)；
#     旋转：three rx=bl rx / three ry=bl rz / three rz=-bl ry
#   - 配色对齐 city.ts 门楼材质桶：wall 8b8478 / ashlar b9b09b / red 8f3a2c /
#     redDark 6b2a20 / wood 5d3a25 / gold c9a13a / roof 2f6b5f
import bpy
import math
import sys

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
M_ASH = mat('ashlar', (0.725, 0.690, 0.608), 0.9)
M_RED = mat('red', (0.561, 0.227, 0.173), 0.8)
M_REDD = mat('red_dark', (0.420, 0.165, 0.125), 0.85)
M_WOOD = mat('wood', (0.365, 0.227, 0.145), 0.9)
M_GOLD = mat('gold', (0.788, 0.631, 0.227), 0.45, 0.55)
M_ROOF = mat('roof', hex_rgb(ROOF_HEX), 0.55, 0.18)


def box(name, sx, sy, sz, x, y, z, material, rx=0.0, ry=0.0):
    # Blender 5.2 坑：transform_apply 会把 location 烘进顶点（原点归零），
    # 之后再设 rotation_euler 变成绕世界原点转——这里绝不 apply。
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    o = bpy.context.active_object
    o.name = name
    o.scale = (sx, sy, sz)
    o.rotation_euler = (rx, ry, 0)
    o.data.materials.append(material)
    return o


def cyl(name, r, h, x, y, z, material, seg=10):
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=h, location=(x, y, z))
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(material)
    return o


parts = []

# ---- 城台 + 挑檐整石 + 女墙（两端）----
parts.append(box('platform', 20, 9, 4, 0, 0, 12, M_WALL))
parts.append(box('cornice_low', 20.6, 9.6, 0.45, 0, 0, 10.1, M_ASH))
parts.append(box('cornice_top', 20.8, 9.8, 0.36, 0, 0, 14.05, M_ASH))
for sx in (-1, 1):
    parts.append(box(f'parapet_{sx}', 0.42, 9.6, 0.9, sx * 10, 0, 14.7, M_ASH))

# ---- 城楼：台明 + 填板墙 + 十二柱（4 角 + 4 檐中柱 + 4 山面）+ 柱础 ----
parts.append(box('tai_ming', 16, 10.4, 0.5, 0, 0, 14.35, M_ASH))
parts.append(box('hall_body', 14.4, 8.4, 4.9, 0, 0, 17.05, M_RED))
for cx in (-7, -2.6, 2.6, 7):
    for cy in (-4.55, 4.55):
        parts.append(box(f'colbase_{cx}_{cy}', 0.62, 0.62, 0.34, cx, cy, 14.77, M_ASH))
        parts.append(cyl(f'col_{cx}_{cy}', 0.25, 5.2, cx, cy, 17.2, M_REDD))
for cx in (-7, 7):
    for cy in (-2.4, 2.4):
        parts.append(box(f'colbase_{cx}_{cy}', 0.62, 0.62, 0.34, cx, cy, 14.77, M_ASH))
        parts.append(cyl(f'col_{cx}_{cy}', 0.25, 5.2, cx, cy, 17.2, M_REDD))

# ---- 板门与直棂窗（填板墙内外两面）----
for sy in (-1, 1):
    parts.append(box(f'door_{sy}', 3.6, 0.22, 3.4, 0, sy * 4.28, 16.5, M_WOOD))
    for wx in (-4.8, 4.8):
        parts.append(box(f'win_{wx}_{sy}', 2.2, 0.18, 1.6, wx, sy * 4.28, 17.5, M_WOOD))

# ---- 额枋 + 檐下斗拱示意 ----
parts.append(box('e_fang', 15.2, 9.4, 0.6, 0, 0, 20.1, M_REDD))
for i in range(-6, 7):
    for sy in (-1, 1):
        parts.append(box(f'dg_{i}_{sy}', 0.34, 1.4, 0.5, i * 1.1, sy * 4.9, 20.65, M_WOOD))

# ---- 两坡瓦顶：檐口 20.9，坡度 0.33rad（three rx=±0.33 → bl rx 同号）----
for sy in (-1, 1):
    parts.append(box(f'roof_{sy}', 17.4, 6.2, 0.34, 0, sy * -2.94, 21.9, M_ROOF, rx=sy * 0.33))
for sy in (-1, 1):
    parts.append(box(f'fengyan_{sy}', 17.6, 0.3, 0.36, 0, sy * -5.42, 20.95, M_REDD))

# ---- 正脊 + 吻（three rz=-sg*0.3 → bl ry=+sg*0.3）----
parts.append(box('ridge', 17.8, 0.64, 0.5, 0, 0, 22.95, M_GOLD))
for sx in (-1, 1):
    parts.append(box(f'chiwen_{sx}', 0.7, 0.5, 1.4, sx * 8.6, 0, 23.6, M_GOLD, ry=sx * 0.3))

tri = 0
for o in bpy.data.objects:
    if o.type == 'MESH':
        tri += sum(len(p.vertices) - 2 for p in o.data.polygons)
print(f'[build_gate_tower] objects={len(bpy.data.objects)} tris={tri}')
assert tri <= 8000, f'三角形数 {tri} 超预算 8000'

bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True)
print(f'[build_gate_tower] exported -> {OUT}')

# 数枢殿 Blender 建模（S9/P0 资产管线试点）
#
# 运行：/d/blender/blender.exe --background --python build_main_hall.py -- <输出.glb> [w] [d]
#
# 设计约束（必须与 city.ts createPalace 的程序化几何同构，只换皮不换骨）：
#   - 数枢殿 w=14 / d=11 / scale=1（city-layout.json），baseH=2.6 / bodyH=6.4
#   - 台基 23×20 / 殿身 14×6.4×11 / 下檐 26×26→16×16 H2.3 / 上檐 13.76→正脊 9.9 H2.9
#   - 门朝 three.js +Z：glTF 导出时 Blender +Y → glTF -Z，所以门必须建在 Blender -Y 侧
#   - 原点在地面中心（three 里 position.set(x,0,z) 直接落位）
#   - 配色对齐 city.ts 材质：stone d6cfbd / body 8f2f24 / column 6d2a20 /
#     roof c9a13a / door 2a1c14 / gold c9a13a
#   - 预算红线：≤8k tri（本脚本目标 ~2.5k）、材质 ≤6、无贴图（纯 PBR 色）
#   - 屋面举折曲线：h(u)=H*u^1.7（檐缓脊陡）+ 檐口微起翘 +0.22*exp(-4u)
import bpy
import math
import sys

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else 'main-hall.glb'
W = float(argv[1]) if len(argv) > 1 else 14.0
D = float(argv[2]) if len(argv) > 2 else 11.0

BASE_H, BODY_H = 2.6, 6.4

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


M_STONE = mat('stone', (0.839, 0.812, 0.741), 0.85)
M_BODY = mat('body_red', (0.561, 0.184, 0.141), 0.85)
M_COL = mat('column_red', (0.427, 0.165, 0.125), 0.8)
M_ROOF = mat('roof_gold', (0.788, 0.631, 0.227), 0.5, 0.2)
M_DOOR = mat('door_dark', (0.165, 0.11, 0.078), 0.7)
M_GOLD = mat('gold', (0.788, 0.631, 0.227), 0.45, 0.55)


def box(name, sx, sy, sz, x, y, z, material):
    # 注意：Blender 5.2 的 transform_apply 会把 location 也烘进顶点（原点归零），
    # 导致后续再设 rotation_euler 变成绕世界原点转——鸱吻曾被甩到 ±9.7。
    # 所以这里不 apply，保留对象自身 scale（glTF 导出对 object scale 支持完好）。
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    o = bpy.context.active_object
    o.name = name
    o.scale = (sx, sy, sz)
    o.data.materials.append(material)
    return o


def cyl(name, r, h, x, y, z, material, seg=12):
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=h, location=(x, y, z))
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(material)
    return o


def curved_hip_roof(name, half_eave_x, half_eave_y, half_ridge, height, base_z, material, levels=10):
    """庑殿顶：檐口矩形 → 正脊线段，举折曲线 + 檐口起翘。Z-up，截面逐层内收。"""
    verts, faces = [], []
    for i in range(levels + 1):
        u = i / levels
        wx = half_eave_x + (half_ridge - half_eave_x) * u
        wy = half_eave_y * (1.0 - u)
        z = base_z + height * (u ** 1.7) + 0.22 * math.exp(-4.0 * u)
        verts.extend([( wx, -wy, z), ( wx, wy, z), (-wx, wy, z), (-wx, -wy, z)])
    for i in range(levels):
        a, b = i * 4, (i + 1) * 4
        # 前檐(-Y) / 右(+X) / 后檐(+Y) / 左(-X)，各一段条带
        faces += [(a + 3, a + 2, b + 2, b + 3), (a + 2, a + 1, b + 1, b + 2),
                  (a + 1, a, b, b + 1), (a, a + 3, b + 3, b)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    mesh.update()
    o = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(o)
    o.data.materials.append(material)
    return o


parts = []
root_z = 0.0

# ---- 台基：两层，上收一档（对应程序化 23×20×2.6）----
parts.append(box('base_lower', W + 9, D + 9, 1.5, 0, 0, 0.75, M_STONE))
parts.append(box('base_upper', W + 7, D + 7, 1.1, 0, 0, 2.05, M_STONE))

# ---- 台阶：南向四级（Blender -Y 侧，即 three 的 +Z 门面）----
step_w = W * 0.42
for i in range(4):
    parts.append(box(f'stair_{i}', step_w, 1.6 - i * 0.2, 0.55,
                     0, -((D + 9) / 2 + 0.6 + i * 0.28), 0.275 + i * 0.55, M_STONE))

# ---- 殿身 ----
parts.append(box('body', W, D, BODY_H, 0, 0, BASE_H + BODY_H / 2, M_BODY))

# ---- 门窗（前脸 -Y）：大门 + 两侧 lattice 窗 ----
parts.append(box('door', W * 0.5, 0.25, BODY_H * 0.62,
                 0, -(D / 2 + 0.125), BASE_H + BODY_H * 0.32, M_DOOR))
for sx in (-1, 1):
    parts.append(box(f'window_{sx}', 1.7, 0.15, 2.3,
                     sx * W * 0.32, -(D / 2 + 0.075), BASE_H + BODY_H * 0.42, M_DOOR))

# ---- 副阶檐带 + 斗拱（金色小斗沿前后檐排开）----
band_y = BASE_H + BODY_H + 0.375
parts.append(box('eave_band', W + 1.2, D + 1.2, 0.75, 0, 0, band_y, M_COL))
n = 11
for i in range(n):
    x = -W / 2 + i * W / (n - 1)
    for sy in (-1, 1):
        parts.append(box(f'dougong_f{i}' if sy < 0 else f'dougong_b{i}',
                         0.55, 0.5, 0.55, x, sy * ((D + 1.2) / 2), band_y + 0.55, M_GOLD))

# ---- 廊柱 + 柱础（前后两排各五根，同程序化布局）----
front = round(W / 3)  # 5
col_z = BASE_H + BODY_H / 2
for i in range(front):
    cx = -W / 2 + i * W / (front - 1)
    for sy in (-1, 1):
        cy = sy * (D / 2 + 0.75)
        parts.append(cyl(f'col_{i}_{sy}', 0.44, BODY_H, cx, cy, col_z, M_COL))
        parts.append(cyl(f'colbase_{i}_{sy}', 0.56, 0.3, cx, cy, 0.15, M_STONE))

# ---- 重檐屋顶（举折曲线）----
roof_base = BASE_H + BODY_H + 0.75
parts.append(curved_hip_roof('roof_lower', (W + 12) / 2, (D + 12) / 2, (W + 2) / 2, 2.3, roof_base, M_ROOF))
parts.append(curved_hip_roof('roof_upper', (W + 2) * 0.43, (D + 2) * 0.43, (W + 2) * 0.31, 2.9, roof_base + 2.3, M_ROOF))

# ---- 正脊 + 鸱吻 ----
ridge_z = roof_base + 2.3 + 2.9 + 0.31
parts.append(box('ridge', (W + 2) * 0.62, 0.62, 0.62, 0, 0, ridge_z, M_GOLD))
for sx in (-1, 1):
    k = box(f'chiwen_{sx}', 0.8, 0.5, 1.5, sx * (W + 2) * 0.31, 0, ridge_z + 0.7, M_GOLD)
    k.rotation_euler = (0, sx * 0.32, 0)

# ---- 收尾：全场景加淡阴影不影响导出；统计面数 ----
tri = 0
for o in bpy.data.objects:
    if o.type == 'MESH':
        tri += sum(len(p.vertices) - 2 for p in o.data.polygons)
print(f'[build_main_hall] objects={len(bpy.data.objects)} tris={tri}')
assert tri <= 8000, f'三角形数 {tri} 超预算 8000'

# ---- 导出 GLB（+Y up，门在 three +Z）----
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True)
print(f'[build_main_hall] exported -> {OUT}')

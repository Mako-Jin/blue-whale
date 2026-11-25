# 殿堂 Blender 建模（S9 资产管线，参数化：主殿/配殿/坊殿/外城诸处共用）
#
# 单殿 CLI：/d/blender/blender.exe --background --python build_main_hall.py -- \
#   <输出.glb> [w逻辑] [d逻辑] [scale] [roofHex] [bodyHex] [colN]
# 批量变体：build_variants.py import 本模块的 build_scene() 复用同一几何。
#
# 设计约束（必须与 city.ts createPalace 的程序化几何同构，只换皮不换骨）：
#   - 程序化几何尺寸 = 逻辑 w/d × scale；baseH=2.6*scale / bodyH=6.4*scale
#   - 台基 (w+9)s×(d+9)s / 殿身 w×6.4s×d / 下檐 (w+12)s 宽 H2.3s / 上檐收至正脊
#   - 门朝 three.js +Z：glTF 导出时 Blender +Y → glTF -Z，所以门必须建在 Blender -Y 侧
#   - 原点在地面中心（three 里 position.set(x,0,z) 直接落位）
#   - 预算红线：≤8k tri、材质 ≤6、无贴图（纯 PBR 色）
#   - 屋面举折曲线：h(u)=H*u^1.7（檐缓脊陡）+ 檐口微起翘
#   - 坐标换算（bl→three，export_yup）：three=(x_b, z_b, -y_b)；
#     旋转：three rx=bl rx / three ry=bl rz / three rz=-bl ry
import bpy
import math
import sys


def hex_rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))


def _mat(name, color, rough=0.85, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    return m


def _box(name, sx, sy, sz, x, y, z, material):
    # 注意：Blender 5.2 的 transform_apply 会把 location 也烘进顶点（原点归零），
    # 导致后续再设 rotation_euler 变成绕世界原点转——鸱吻曾被甩到 ±9.7。
    # 所以这里不 apply，保留对象自身 scale（glTF 导出对 object scale 支持完好）。
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    o = bpy.context.active_object
    o.name = name
    o.scale = (sx, sy, sz)
    o.data.materials.append(material)
    return o


def _cyl(name, r, h, x, y, z, material, seg=12):
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=h, location=(x, y, z))
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(material)
    return o


def _curved_hip_roof(scene, name, half_eave_x, half_eave_y, half_ridge, height, base_z, material, lift, levels=10):
    """庑殿顶：檐口矩形 → 正脊线段，举折曲线 + 檐口起翘。Z-up，截面逐层内收。"""
    verts, faces = [], []
    for i in range(levels + 1):
        u = i / levels
        wx = half_eave_x + (half_ridge - half_eave_x) * u
        wy = half_eave_y * (1.0 - u)
        z = base_z + height * (u ** 1.7) + lift * math.exp(-4.0 * u)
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


def build_scene(W, D, K, roof_hex, body_hex, col_n):
    """在当前（空）场景建一座殿。W/D 逻辑尺寸、K=scale，col_n 前檐柱数。
    返回三角形数。geometry 与 city.ts createPalace 同构（见文件头约束）。"""
    scene = bpy.context.scene
    S = K
    BASE_H, BODY_H = 2.6 * S, 6.4 * S
    w, d = W * S, D * S

    M_STONE = _mat('stone', (0.839, 0.812, 0.741), 0.85)
    M_BODY = _mat('body_red', hex_rgb(body_hex), 0.85)
    M_COL = _mat('column_red', (0.427, 0.165, 0.125), 0.8)
    M_ROOF = _mat('roof', hex_rgb(roof_hex), 0.5, 0.2)
    M_DOOR = _mat('door_dark', (0.165, 0.11, 0.078), 0.7)
    M_GOLD = _mat('gold', (0.788, 0.631, 0.227), 0.45, 0.55)

    # ---- 台基：两层，上收一档（对应程序化 (w+9)s×(d+9)s×2.6s）----
    _box('base_lower', w + 9 * S, d + 9 * S, 1.5 * S, 0, 0, 0.75 * S, M_STONE)
    _box('base_upper', w + 7 * S, d + 7 * S, 1.1 * S, 0, 0, 2.05 * S, M_STONE)

    # ---- 台阶：南向四级（Blender -Y 侧，即 three 的 +Z 门面）----
    step_w = w * 0.42
    for i in range(4):
        _box(f'stair_{i}', step_w, (1.6 - i * 0.2) * S, 0.55 * S,
             0, -((d + 9 * S) / 2 + 0.6 * S + i * 0.28 * S), 0.275 * S + i * 0.55 * S, M_STONE)

    # ---- 殿身 ----
    _box('body', w, d, BODY_H, 0, 0, BASE_H + BODY_H / 2, M_BODY)

    # ---- 门窗（前脸 -Y）：大门 + 两侧 lattice 窗 ----
    _box('door', w * 0.5, 0.25 * S, BODY_H * 0.62,
         0, -(d / 2 + 0.125 * S), BASE_H + BODY_H * 0.32, M_DOOR)
    for sx in (-1, 1):
        _box(f'window_{sx}', 1.7 * S, 0.15 * S, 2.3 * S,
             sx * w * 0.32, -(d / 2 + 0.075 * S), BASE_H + BODY_H * 0.42, M_DOOR)

    # ---- 副阶檐带 + 斗拱（金色小斗沿前后檐排开）----
    band_y = BASE_H + BODY_H + 0.375 * S
    _box('eave_band', w + 1.2 * S, d + 1.2 * S, 0.75 * S, 0, 0, band_y, M_COL)
    for i in range(col_n):
        x = -w / 2 + i * w / (col_n - 1)
        for sy in (-1, 1):
            _box(f'dougong_f{i}' if sy < 0 else f'dougong_b{i}',
                 0.55 * S, 0.5 * S, 0.55 * S, x, sy * ((d + 1.2 * S) / 2), band_y + 0.55 * S, M_GOLD)

    # ---- 廊柱 + 柱础（前后两排各 colN 根，同程序化布局 round(w/3)）----
    col_r = 0.42 * S
    col_z = BASE_H + BODY_H / 2
    for i in range(col_n):
        cx = -w / 2 + i * w / (col_n - 1)
        for sy in (-1, 1):
            cy = sy * (d / 2 + 0.75 * S)
            _cyl(f'col_{i}_{sy}', col_r, BODY_H, cx, cy, col_z, M_COL)
            _cyl(f'colbase_{i}_{sy}', col_r * 1.27, 0.3 * S, cx, cy, 0.15 * S, M_STONE)

    # ---- 重檐屋顶（举折曲线；檐口宽度与程序化 (w±n)*S 同口径）----
    roof_base = BASE_H + BODY_H + 0.75 * S
    _curved_hip_roof(scene, 'roof_lower', (w + 12 * S) / 2, (d + 12 * S) / 2, (w + 2 * S) / 2,
                     2.3 * S, roof_base, M_ROOF, 0.22 * S)
    _curved_hip_roof(scene, 'roof_upper', (w + 2 * S) * 0.43, (d + 2 * S) * 0.43, (w + 2 * S) * 0.31,
                     2.9 * S, roof_base + 2.3 * S, M_ROOF, 0.22 * S)

    # ---- 正脊 + 鸱吻 ----
    ridge_z = roof_base + 2.3 * S + 2.9 * S + 0.31 * S
    _box('ridge', (w + 2 * S) * 0.62, 0.62 * S, 0.62 * S, 0, 0, ridge_z, M_GOLD)
    for sx in (-1, 1):
        k = _box(f'chiwen_{sx}', 0.8 * S, 0.5 * S, 1.5 * S, sx * (w + 2 * S) * 0.31, 0, ridge_z + 0.7 * S, M_GOLD)
        k.rotation_euler = (0, 0, sx * 0.32)  # three ry=+0.32 → bl rz=+0.32（见文件头换算表）

    tri = 0
    for o in bpy.data.objects:
        if o.type == 'MESH':
            tri += sum(len(p.vertices) - 2 for p in o.data.polygons)
    return tri


def export_glb(out):
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True)


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    OUT = argv[0] if argv else 'main-hall.glb'
    W = float(argv[1]) if len(argv) > 1 else 14.0   # 逻辑宽（与 city-layout.json 同口径）
    D = float(argv[2]) if len(argv) > 2 else 11.0
    K = float(argv[3]) if len(argv) > 3 else 1.0    # scale
    ROOF_HEX = argv[4] if len(argv) > 4 else 'c9a13a'
    BODY_HEX = argv[5] if len(argv) > 5 else '8f2f24'
    COL_N = int(argv[6]) if len(argv) > 6 else max(2, round(W / 3))

    bpy.ops.wm.read_factory_settings(use_empty=True)
    tri = build_scene(W, D, K, ROOF_HEX, BODY_HEX, COL_N)
    print(f'[build_main_hall] objects={len(bpy.data.objects)} tris={tri}')
    assert tri <= 8000, f'三角形数 {tri} 超预算 8000'
    export_glb(OUT)
    print(f'[build_main_hall] exported -> {OUT}')

# -*- coding: utf-8 -*-
# 告示亭设计稿渲染（与 src/world/screen-hall.ts 的尺寸一一对应）
#
# 运行：/d/blender/blender.exe --background --python preview_screen_hall.py -- <输出前缀>
#
# 为什么要单独渲一遍：城里机位被殿柱、栏杆、街道装饰物塞满，正视图几乎拍不到
# 亭子全貌（第三人称相机又永远把角色放画面中心）。这里用同一组数值建一个干净的
# 亭子 + 屏风，只为确认"比例像不像一座亭子"。
#
# 尺寸来源（中屏基准，screen-hall.ts）：
#   石台 4.8×0.22×1.0 @0.11 / 下枋 4.8×0.12×0.24 @0.28 / 上枋 4.8×0.17×0.28 @2.345
#   柱础 0.62×0.1×0.62 @±2.2,0.27 / 柱 0.42×2.04×0.42 @±2.2,1.24
#   顶坡 5.0×0.07×0.8 rotateX±0.52 @2.64,z=±0.347 / 封檐 5.04×0.13×0.06 @2.466,±0.72
#   脊 5.08×0.11×0.15 @2.814
#   屏风 3.4×2.1 @y=1.21（底边 0.16，插进台面 6cm）
import bpy
import math
import sys

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
PREFIX = argv[0] if argv else '/tmp/screen-hall'

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def mat(name, rgb, rough=0.9):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1.0)
    b.inputs['Roughness'].default_value = rough
    return m


M_STONE = mat('stone', (0.61, 0.58, 0.53))
M_WOOD = mat('wood', (0.54, 0.35, 0.20))
M_TILE = mat('tile', (0.35, 0.40, 0.44), 0.7)
M_PAPER = mat('paper', (0.94, 0.90, 0.79), 0.95)


def box(name, w, h, d, x, y, z, m, rx=0.0):
    """w=沿 X 宽，h=沿 Z 高，d=沿 Y 进深（Blender 是 Z 向上，和 three 的 Y 向上不同）。"""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    o = bpy.context.active_object
    o.name = name
    o.scale = (w, d, h)
    o.rotation_euler = (rx, 0, 0)
    o.data.materials.append(m)
    return o


# ---- 石台 / 枋 ----
box('base', 4.8, 0.22, 1.0, 0, 0, 0.11, M_STONE)
box('rail_low', 4.8, 0.12, 0.24, 0, 0, 0.28, M_WOOD)
box('rail_top', 4.8, 0.17, 0.28, 0, 0, 2.345, M_WOOD)
for sx in (-1, 1):
    box(f'plinth_{sx}', 0.62, 0.1, 0.62, sx * 2.2, 0, 0.27, M_STONE)
    box(f'col_{sx}', 0.42, 2.04, 0.42, sx * 2.2, 0, 1.24, M_WOOD)

# ---- 两坡瓦顶 + 瓦垄 + 封檐 + 正脊 ----
#
# 数值与 src/world/screen-hall.ts 的 buildTileGeometry() 一一对应。
# Blender 是 Z 向上、Y 为进深，three 是 Y 向上、Z 为进深，所以这里 (x, y, z)
# 对应 TS 的 (x, z, y)：坡面进深走 Y，高度走 Z。
SLOPE = 0.52
EAVE_Y = 2.64          # TS 的 eaveY（高度）
HALF_DEPTH = 0.4
SPAN = 5.0
RUNGS = 13             # 每坡瓦垄数
RUNG_W = 0.12
RUNG_H = 0.075
RUNG_D = 0.78

for sz in (-1, 1):
    # 坡板：TS 里 (span, 0.07, 0.8) 绕 X 转 sz*slope，再平移到 z=sz*0.4*cos
    box(f'slope_{sz}', SPAN, 0.07, 0.8,
        0, sz * HALF_DEPTH * math.cos(SLOPE), EAVE_Y, M_TILE, sz * SLOPE)

    # 瓦垄：沿坡面法线抬起 5cm。法线 = (0, cosθ, sz·sinθ)（three 坐标），
    # 换到 Blender 的 (y=进深, z=高) 就是 (0, sz·sinθ, cosθ)。
    ny = math.cos(SLOPE)
    nz = sz * math.sin(SLOPE)
    for i in range(RUNGS):
        x = -SPAN / 2 + SPAN * (i + 0.5) / RUNGS
        box(f'rung_{sz}_{i}', RUNG_W, RUNG_H, RUNG_D,
            x,
            sz * HALF_DEPTH * math.cos(SLOPE) + ny * 0.05,
            EAVE_Y + nz * 0.05,
            M_TILE, sz * SLOPE)

    # 封檐板
    box(f'fascia_{sz}', SPAN + 0.04, 0.13, 0.06, 0, sz * 0.72, EAVE_Y - 0.174, M_TILE)

# 正脊：TS 的 box(span+0.08, 0.2, 0.18, 0, eaveY+0.2, 0) → Blender 高 0.2、进深 0.18
box('ridge', SPAN + 0.08, 0.2, 0.18, 0, 0, EAVE_Y + 0.2, M_TILE)
# 两端脊头：box(0.16, 0.3, 0.22, ±(span/2+0.02), eaveY+0.24, 0)
for sx in (-1, 1):
    box(f'ridge_head_{sx}', 0.16, 0.3, 0.22, sx * (SPAN / 2 + 0.02), 0, EAVE_Y + 0.24, M_TILE)

# ---- 屏风（真实是 CSS3D，这里用一块板代替）----
box('screen', 3.4, 2.1, 0.04, 0, 0, 1.21, M_PAPER)

# ---- 世界与灯 ----
# 环境光压到 0.25：瓦垄只有 5.5cm 厚，全靠顶面与侧面的明暗差才看得出来。
# 环境光一高，所有面亮度趋同，屋顶就糊成一块板——第一版评审就是这么被骗过去的。
world = bpy.data.worlds.new('w')
scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (0.52, 0.60, 0.72, 1.0)
world.node_tree.nodes['Background'].inputs[1].default_value = 0.25
sun = bpy.data.lights.new('sun', 'SUN')
sun.energy = 4.5
sun_o = bpy.data.objects.new('sun', sun)
# 高角度侧光：太阳偏在右后上方，瓦垄两侧一明一暗
sun_o.rotation_euler = (math.radians(34), 0, math.radians(52))
scene.collection.objects.link(sun_o)

cam_data = bpy.data.cameras.new('cam')
cam_data.lens = 50
cam = bpy.data.objects.new('cam', cam_data)
scene.collection.objects.link(cam)
scene.camera = cam

scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 1280
scene.render.resolution_y = 800
scene.render.film_transparent = False
# AgX（5.x 默认）会把这种低饱和的灰瓦压成一片雾，评审看不出瓦垄和正脊的层次
scene.view_settings.view_transform = 'Standard'
scene.view_settings.look = 'None'

# 机位要能看见瓦面：亭子总高 2.9，相机低于檐口就只能看到一条板边。
# 所以正/侧视保留"人在亭前"的低机位（看比例），另加两个俯视机位（看瓦垄与正脊）。
VIEWS = [
    ('front', (0, -9.5, 2.2), (0, 0, 1.5), 0),
    ('oblique', (6.0, -7.0, 5.0), (0, 0, 2.0), 0),
    ('roof', (2.4, -3.4, 4.8), (0, 0, 2.66), 0),
    # 正交正上方：唯一能"数瓦垄"的机位。透视俯视永远会被近大远小骗。
    ('roof-top', (0, 0, 12.0), (0, 0, 2.7), 6.4),
    ('side', (9.5, 0, 2.4), (0, 0, 1.5), 0),
    ('back', (0, 9.0, 2.6), (0, 0, 1.5), 0),
]
from mathutils import Vector

for name, pos, look, ortho in VIEWS:
    cam.location = pos
    if ortho:
        cam_data.type = 'ORTHO'
        cam_data.ortho_scale = ortho
    else:
        cam_data.type = 'PERSP'
    # 相机默认朝 -Z：用 to_track_quat 把 -Z 对准目标，比自己算欧拉角可靠
    cam.rotation_euler = (Vector(look) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = f'{PREFIX}-{name}.png'
    bpy.ops.render.render(write_still=True)
    print(f'[screen-hall] saved {scene.render.filepath}')

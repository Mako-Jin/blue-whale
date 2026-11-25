# -*- coding: utf-8 -*-
"""build_props.py — P3 点缀资产：行道树 / 灯笼 / 石狮（bpy 无头批量，一次出三件）

用法:
  blender --background --python build_props.py -- <输出目录>

坐标系约定（与 build_main_hall.py 相同，export_yup）:
  three.js 里  (x, y, z)  ←→  Blender 里  (x_b, z_b, -y_b)
  即 Blender 的 +Z 是高度；物体「正面」要朝 three +z 时，在 Blender 里朝 -y 建。

预算红线（P3）: 单资产 ≤2k tris。tree ~145 / lantern ~230 / lion ~700。
"""

import bpy
import math
import sys
import os

# three.js 材质色（tree 的 leaf 是白底——实例色 instanceColor 按季节染色，
# 材质色必须接近白，染色才准；trunk/paper/cap 深浅色由本表给 Blender 参考）
COLORS = {
    'trunk': (0.29, 0.21, 0.14, 1),
    'leaf': (0.95, 0.97, 0.92, 1),      # 白底，前端 instanceColor 染季色
    'paper': (1.0, 0.35, 0.24, 1),      # 灯笼纸（前端换 matLantern 基础色材质）
    'wood': (0.42, 0.30, 0.18, 1),      # 灯笼帽/流苏座 + 灯柱（前端换 matWood）
    'stone': (0.62, 0.61, 0.57, 1),     # 石狮
    'mane': (0.45, 0.44, 0.42, 1),      # 石狮鬃毛
}


def mat_new(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = COLORS[name]
    b.inputs['Roughness'].default_value = 0.85
    return m


def clean():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    for block in (bpy.data.meshes, bpy.data.materials):
        for x in list(block):
            if x.users == 0:
                block.remove(x)


def assign(obj, material):
    obj.data.materials.append(material)


def build_tree(mats):
    """行道树：原点在树根（地面）。前端以「单矩阵·底部锚点」实例化 620 棵，
    trunk/leaf 两个材质各一个 InstancedMesh（leaf 吃 instanceColor 季色）。"""
    # 树干：略带锥度
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.42, depth=3.8, location=(0, 0, 1.9))
    t = bpy.context.active_object
    t.name = 'tree_trunk'
    assign(t, mats['trunk'])
    bpy.ops.object.transform_apply(scale=True)

    # 冠：三簇低模球（主簇 subd1 + 两小簇 subd0），错位营造自然感。
    # 注意每簇底缘必须插进树干顶（z-h*r < 3.8），否则渲染/实机都穿帮成「悬空叶球」。
    blobs = [(0, 0, 5.6, 2.5, 1), (1.3, 0.9, 4.4, 1.7, 0), (-1.2, -0.7, 6.9, 1.6, 0)]
    for i, (x, y, z, r, sub) in enumerate(blobs):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=(x, y, z))
        o = bpy.context.active_object
        o.name = f'tree_leaf_{i}'
        assign(o, mats['leaf'])
    return ('tree', ['tree_trunk'] + [f'tree_leaf_{i}' for i in range(3)])


def build_lantern(mats):
    """灯笼：原点在灯球中心（前端挂 y≈4.85 处）。paper 材质件换 matLantern
    （夜间点亮逻辑改这个共享材质即可），wood 材质件换 matWood。"""
    # 纸罩：竖椭圆球（12×8 段）
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.38, location=(0, 0, 0))
    b = bpy.context.active_object
    b.name = 'lantern_paper'
    b.scale = (1.0, 1.0, 1.28)
    assign(b, mats['paper'])

    # 上下帽 + 流苏（wood 件）
    for i, (z, h) in enumerate([(0.52, 0.14), (-0.52, 0.14)]):
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.15, depth=h, location=(0, 0, z))
        o = bpy.context.active_object
        o.name = f'lantern_cap_{i}'
        assign(o, mats['wood'])
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.1, depth=0.34, location=(0, 0, -0.76))
    s = bpy.context.active_object
    s.name = 'lantern_tassel'
    assign(s, mats['wood'])
    return ('lantern', ['lantern_paper', 'lantern_cap_0', 'lantern_cap_1', 'lantern_tassel'])


def build_lion(mats):
    """石狮：原点在底座地面中心，面朝 Blender -y（即 three +z = 殿门方向）。
    前端成对摆放（左雄右雌同模镜像），石质单色 + 深色鬃毛。"""
    names = []
    # 底座（须弥座感：两层方台）
    for i, (w, d, h, z) in enumerate([(1.15, 1.45, 0.22, 0.11), (0.95, 1.2, 0.2, 0.32)]):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, z))
        o = bpy.context.active_object
        o.name = f'lion_plinth_{i}'
        o.scale = (w, d, h)
        assign(o, mats['stone'])
        names.append(o.name)
    # 身：前倾的蹲坐椭球
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.42, location=(0, 0.06, 0.78))
    body = bpy.context.active_object
    body.name = 'lion_body'
    body.scale = (0.82, 0.95, 1.0)
    body.rotation_euler = (math.radians(-14), 0, 0)
    assign(body, mats['stone'])
    names.append('lion_body')
    # 前腿两根
    for i, x in enumerate([-0.22, 0.22]):
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.1, depth=0.55, location=(x, -0.3, 0.4))
        o = bpy.context.active_object
        o.name = f'lion_leg_{i}'
        o.rotation_euler = (math.radians(18), 0, 0)
        assign(o, mats['stone'])
        names.append(o.name)
    # 头 + 鬃毛圈
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=9, radius=0.3, location=(0, -0.16, 1.22))
    h = bpy.context.active_object
    h.name = 'lion_head'
    assign(h, mats['stone'])
    names.append('lion_head')
    bpy.ops.mesh.primitive_torus_add(major_segments=12, minor_segments=7, major_radius=0.3, minor_radius=0.12, location=(0, -0.1, 1.18))
    m = bpy.context.active_object
    m.name = 'lion_mane'
    m.rotation_euler = (math.radians(78), 0, 0)
    assign(m, mats['mane'])
    names.append('lion_mane')
    return ('lion', names)


def main():
    argv = sys.argv[sys.argv.index('--') + 1:]
    out_dir = argv[0]
    os.makedirs(out_dir, exist_ok=True)

    mats = {k: mat_new(k) for k in COLORS}
    for m in mats.values():
        m.use_fake_user = True  # 防 clean() 把无引用材质回收掉（下一轮 build 还要用）
    builders = [build_tree, build_lantern, build_lion]

    for build in builders:
        clean()
        name, objs = build(mats)
        # 选集并导出（其余对象已删）
        total = sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
        glb = os.path.join(out_dir, f'{name}.glb')
        bpy.ops.export_scene.gltf(
            filepath=glb,
            export_format='GLB',
            export_yup=True,
            export_apply=False,
        )
        print(f'[build_props] {name}: {len(objs)} parts, {total} tris -> {glb}')


main()

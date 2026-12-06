# -*- coding: utf-8 -*-
"""build_lamp.py — 城市路灯（灯柱 + 灯笼）完整资产（bpy 无头）

用法:
  blender --background --python build_lamp.py -- <输出目录>

为什么要重做：原先只有「灯笼头」是 Blender 的（lantern.glb 的纸罩/帽/流苏），
灯柱还是前端一根 CylinderGeometry —— 实机看着像一根球棒插在地上：没有石座、
没有收分、没有柱箍，夜里也只是一颗发红光的球。这里把整根灯柱做成一件事：
八角石座 → 收分木柱（两道箍）→ 柱顶托板 → 灯笼（纸罩 + 上下帽 + 流苏）。

坐标系（与 build_props.py 一致，export_yup）:
  three.js (x, y, z) ←→ Blender (x, z_b, -y_b)，Blender +Z 是高度。
  **原点在柱底（地面）**：前端按「单矩阵·底部锚点」实例化，灯笼中心在 y=4.85，
  与护栏/御道灯原有的挂点完全一致（布局不用动）。

材质名必须留在 stone / wood / paper 三种上：前端按材质名把几何拆成
石座 / 木件 / 纸罩三份，分别换 matStone / matWood / matLantern
（灯笼的昼夜变色就靠共享 matLantern 实现）。

预算：单资产 ≤2k tris，实测约 0.5k。
"""

import bpy
import sys
import os

COLORS = {
    'stone': (0.62, 0.61, 0.57, 1),   # 石座（前端 matStone）
    'wood': (0.42, 0.30, 0.18, 1),    # 柱身/柱箍/托板/帽/流苏（前端 matWood）
    'paper': (1.0, 0.35, 0.24, 1),    # 灯笼纸（前端 matLantern，夜间点亮）
}

# 灯球中心高度：与前端挂点、旧 lantern.glb 的挂法一致
LANTERN_Y = 4.85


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
    return obj


def cyl(name, verts, r_bot, r_top, h, z, material):
    """圆柱/锥台：底部半径 r_bot、顶部半径 r_top，中心高度 z。"""
    bpy.ops.mesh.primitive_cone_add(
        vertices=verts, radius1=r_bot, radius2=r_top, depth=h, location=(0, 0, z))
    o = bpy.context.active_object
    o.name = name
    return assign(o, material)


def build_lamp(mats):
    names = []

    # 1) 八角石座：两层须弥座，压住柱脚（也解决旧版「柱子直接戳进地里」的观感）
    names.append(cyl('lamp_base_0', 8, 0.38, 0.36, 0.18, 0.09, mats['stone']).name)
    names.append(cyl('lamp_base_1', 8, 0.30, 0.28, 0.16, 0.26, mats['stone']).name)

    # 2) 收分木柱：底 0.15 → 顶 0.10，高 4.05（柱顶 4.39 接托板）
    names.append(cyl('lamp_pole', 8, 0.15, 0.10, 4.05, 0.34 + 4.05 / 2, mats['wood']).name)

    # 3) 两道柱箍：给 4 米高的柱子一个尺度参照，否则近看是一根光杆
    for i, z in enumerate([1.35, 3.15]):
        names.append(cyl(f'lamp_collar_{i}', 8, 0.137, 0.137, 0.07, z, mats['wood']).name)

    # 4) 柱顶托板：灯笼的「底座」，也挡住纸罩与柱子的接缝
    names.append(cyl('lamp_plate', 8, 0.24, 0.20, 0.07, 4.42, mats['wood']).name)

    # 5) 灯笼纸罩：竖椭圆球（12×8 段，与旧 lantern.glb 同参数，观感连续）
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=12, ring_count=8, radius=0.38, location=(0, 0, LANTERN_Y))
    paper = bpy.context.active_object
    paper.name = 'lamp_paper'
    paper.scale = (1.0, 1.0, 1.28)
    assign(paper, mats['paper'])
    names.append(paper.name)

    # 6) 上下帽 + 流苏（木件）：与旧灯笼同一套尺寸，换模型不换观感
    for i, dz in enumerate([0.52, -0.52]):
        names.append(
            cyl(f'lamp_cap_{i}', 8, 0.15, 0.15, 0.14, LANTERN_Y + dz, mats['wood']).name)
    bpy.ops.mesh.primitive_cone_add(
        vertices=8, radius1=0.1, radius2=0.02, depth=0.34, location=(0, 0, LANTERN_Y - 0.76))
    tassel = bpy.context.active_object
    tassel.name = 'lamp_tassel'
    assign(tassel, mats['wood'])
    names.append(tassel.name)

    return ('lamp', names)


def main():
    argv = sys.argv[sys.argv.index('--') + 1:]
    out_dir = argv[0]
    os.makedirs(out_dir, exist_ok=True)

    # 先清场再建材质：clean() 会把零引用的数据块回收，材质先建会被一起清掉
    # （报错是 StructRNA of type Material has been removed）
    clean()
    mats = {k: mat_new(k) for k in COLORS}
    name, objs = build_lamp(mats)
    total = sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
    glb = os.path.join(out_dir, f'{name}.glb')
    bpy.ops.export_scene.gltf(
        filepath=glb,
        export_format='GLB',
        export_yup=True,
        export_apply=False,
    )
    print(f'[build_lamp] {name}: {len(objs)} parts, {total} polys -> {glb}')


main()

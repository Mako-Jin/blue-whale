"""蓝鲸城参数化建筑模板（Phase 0 P0.6）。

用途：用 Blender 无头模式生成一座符合 `docs/specs/asset-spec.md` 的殿宇，
一次输出 L0/L1/L2 三个 GLB，并打印清单所需的占地、总高与三角面。

用法（Blender 4.x）：
    blender -b -P tools/blender/bluewhale_asset_template.py -- \
        --node-key dianji-pavilion --width 12 --depth 9 --height 6 \
        --output-dir whale-frontend/platform-apps/whale-world/public/assets/models

坐标口径：
- Blender 内 Z 向上、正面朝 -Y；GLTF 导出后为 +Y 向上、正面 +Z。
- 尺寸直接按米建模，原点在占地中心，地面 z=0；导出时应用缩放。
- 材质命名 `mat-<nodeKey>-<part>`，网格 `SM_<nodeKey>_<part>`。

注意：本机未安装 Blender 时只能做语法检查，样板殿需在 Blender 环境执行本脚本。
"""

import argparse
import json
import os
import sys

import bpy
from mathutils import Vector


def parse_args() -> argparse.Namespace:
    """解析 Blender 参数分隔符后的命令行参数。"""
    argv = sys.argv
    raw = argv[argv.index("--") + 1 :] if "--" in argv else []
    parser = argparse.ArgumentParser(description="蓝鲸城参数化建筑模板")
    parser.add_argument("--node-key", required=True, help="与 city-zoning.md 一致的 nodeKey")
    parser.add_argument("--width", type=float, default=12.0, help="面阔（米）")
    parser.add_argument("--depth", type=float, default=9.0, help="进深（米）")
    parser.add_argument("--height", type=float, default=6.0, help="檐口高（米，不含台基与屋顶）")
    parser.add_argument("--door-width", type=float, default=2.4, help="门洞宽（米）")
    parser.add_argument("--output-dir", required=True, help="GLB 输出目录")
    parser.add_argument("--preview", default="", help="可选：L0 预览图输出路径（PNG）")
    return parser.parse_args(raw)


def make_material(name: str, color: tuple[float, float, float, float], roughness: float) -> bpy.types.Material:
    """创建 Principled 材质；关闭背面剔除，避免薄片屋顶在 LOD 下漏面。"""
    material = bpy.data.materials.new(name=name)
    material.use_nodes = True
    material.use_backface_culling = False
    material.diffuse_color = color
    bsdf = material.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Roughness"].default_value = roughness
    return material


def apply_planar_uv_per_meter(obj: bpy.types.Object) -> None:
    """按主法线方向做平面投影，保证 1 UV 单位 = 1 米。"""
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_data = mesh.uv_layers.active.data
    for polygon in mesh.polygons:
        nx, ny, nz = abs(polygon.normal.x), abs(polygon.normal.y), abs(polygon.normal.z)
        if nz >= nx and nz >= ny:
            axis_u, axis_v = 0, 1
        elif nx >= ny:
            axis_u, axis_v = 1, 2
        else:
            axis_u, axis_v = 0, 2
        for loop_index in polygon.loop_indices:
            vertex = mesh.vertices[mesh.loops[loop_index].vertex_index]
            uv_data[loop_index].uv = (vertex.co[axis_u], vertex.co[axis_v])


def add_box(name: str, size: tuple[float, float, float], location: tuple[float, float, float],
            material: bpy.types.Material) -> bpy.types.Object:
    """添加一个按米指定尺寸的立方体。"""
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.active_object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(material)
    apply_planar_uv_per_meter(obj)
    return obj


def add_column(name: str, radius: float, height: float, x: float, y: float, z: float,
               material: bpy.types.Material, segments: int = 12) -> bpy.types.Object:
    """添加圆柱形檐柱；远 LOD 可降低分段数。"""
    bpy.ops.mesh.primitive_cylinder_add(vertices=segments, radius=radius, depth=height, location=(x, y, z))
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(material)
    apply_planar_uv_per_meter(obj)
    return obj


def add_roof(name: str, width: float, depth: float, eave_z: float, height: float,
             material: bpy.types.Material) -> bpy.types.Object:
    """添加四坡屋顶：矩形檐口 + 一条正脊。"""
    overhang = 1.2
    half_w = width / 2 + overhang
    half_d = depth / 2 + overhang
    ridge_half = max(0.9, width * 0.16)
    ridge_z = eave_z + height
    vertices = [
        (-half_w, -half_d, eave_z),
        (half_w, -half_d, eave_z),
        (half_w, half_d, eave_z),
        (-half_w, half_d, eave_z),
        (-ridge_half, 0.0, ridge_z),
        (ridge_half, 0.0, ridge_z),
    ]
    faces = [
        (0, 1, 5, 4),
        (2, 3, 4, 5),
        (3, 0, 4),
        (1, 2, 5),
        (0, 3, 2, 1),
    ]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.validate()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(material)
    apply_planar_uv_per_meter(obj)
    return obj


def reset_scene() -> None:
    """重置为空场景并设置米制单位；只在创建材质前调用一次。"""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.scene.unit_settings.scale_length = 1.0


def clear_objects() -> None:
    """删除上一 LOD 的对象，但保留材质数据块。"""
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)


def build_lod(lod: int, args: argparse.Namespace, mats: dict[str, bpy.types.Material]) -> tuple[list[bpy.types.Object], float]:
    """按 LOD 生成建筑，返回网格与总高。"""
    clear_objects()
    width, depth, wall_h = args.width, args.depth, args.height
    base_h = 0.5
    roof_h = max(1.6, width * 0.16)
    total_h = base_h + wall_h + roof_h
    objects: list[bpy.types.Object] = []

    # 台基：比占地各外扩 0.4m
    objects.append(add_box(
        f"SM_{args.node_key}_base", (width + 0.8, depth + 0.8, base_h),
        (0.0, 0.0, base_h / 2), mats["stone"],
    ))

    wall_z = base_h + wall_h / 2
    wall_t = 0.4
    back_y = depth / 2
    front_y = -depth / 2

    # 后墙与两山墙
    objects.append(add_box(f"SM_{args.node_key}_wall_back", (width, wall_t, wall_h),
                           (0.0, back_y, wall_z), mats["wall"]))
    for side, x in (("left", -width / 2), ("right", width / 2)):
        objects.append(add_box(f"SM_{args.node_key}_wall_{side}", (wall_t, depth, wall_h),
                               (x, 0.0, wall_z), mats["wall"]))

    # 前墙：L2 简化为整面，其余保留门洞
    if lod == 2:
        objects.append(add_box(f"SM_{args.node_key}_wall_front", (width, wall_t, wall_h),
                               (0.0, front_y, wall_z), mats["wall"]))
    else:
        door_w = min(args.door_width, width * 0.4)
        door_h = min(3.0, wall_h * 0.6)
        side_w = (width - door_w) / 2
        objects.append(add_box(
            f"SM_{args.node_key}_wall_front_left", (side_w, wall_t, wall_h),
            (-(door_w + side_w) / 2, front_y, wall_z), mats["wall"],
        ))
        objects.append(add_box(
            f"SM_{args.node_key}_wall_front_right", (side_w, wall_t, wall_h),
            ((door_w + side_w) / 2, front_y, wall_z), mats["wall"],
        ))
        lintel_h = wall_h - door_h
        objects.append(add_box(
            f"SM_{args.node_key}_wall_lintel", (door_w, wall_t, lintel_h),
            (0.0, front_y, base_h + door_h + lintel_h / 2), mats["wall"],
        ))

    # 檐柱：L0 八根，L1 四角，L2 无；放在立面外侧，避免被墙体挡住
    column_h = wall_h
    column_z = base_h + column_h / 2
    out = 0.25
    if lod == 0:
        positions = [
            (-width * 0.3, -depth / 2 - out), (width * 0.3, -depth / 2 - out),
            (-width / 2 + 0.8, depth / 2 + out), (0.0, depth / 2 + out), (width / 2 - 0.8, depth / 2 + out),
            (-width / 2 - out, 0.0), (width / 2 + out, 0.0),
        ]
    elif lod == 1:
        positions = [
            (-width / 2 + 0.6, -depth / 2 - out), (width / 2 - 0.6, -depth / 2 - out),
            (-width / 2 + 0.6, depth / 2 + out), (width / 2 - 0.6, depth / 2 + out),
        ]
    else:
        positions = []
    for index, (x, y) in enumerate(positions):
        objects.append(add_column(f"SM_{args.node_key}_column_{index}", 0.3, column_h, x, y,
                                  column_z, mats["wood"], segments=12 if lod == 0 else 6))

    # 斗拱与门框：仅 L0
    if lod == 0:
        for index, (x, y) in enumerate(positions):
            objects.append(add_box(
                f"SM_{args.node_key}_bracket_{index}", (1.0, 1.0, 0.35),
                (x, y, base_h + wall_h + 0.17), mats["trim"],
            ))
        door_w = min(args.door_width, width * 0.4)
        door_h = min(3.0, wall_h * 0.6)
        for side, x in (("left", -door_w / 2 - 0.15), ("right", door_w / 2 + 0.15)):
            objects.append(add_box(
                f"SM_{args.node_key}_door_{side}", (0.3, 0.5, door_h + 0.3),
                (x, front_y, base_h + (door_h + 0.3) / 2), mats["wood"],
            ))
        objects.append(add_box(
            f"SM_{args.node_key}_door_top", (door_w + 0.6, 0.5, 0.3),
            (0.0, front_y, base_h + door_h + 0.15), mats["wood"],
        ))

    # 屋顶
    objects.append(add_roof(f"SM_{args.node_key}_roof", width, depth, base_h + wall_h, roof_h,
                            mats["roof"]))
    return objects, total_h


def triangle_count(objects: list[bpy.types.Object]) -> int:
    """按多边形顶点数估算三角面（导出器会三角化）。"""
    total = 0
    for obj in objects:
        for polygon in obj.data.polygons:
            total += max(1, len(polygon.vertices) - 2)
    return total


def export_lod(lod: int, objects: list[bpy.types.Object], output_path: str) -> None:
    """导出选中网格为 GLB。"""
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0] if objects else None
    bpy.ops.export_scene.gltf(
        filepath=output_path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
    )


def render_preview(path: str, width: float, depth: float, height: float) -> None:
    """用 Workbench 渲染一张 L0 预览图，供人工验收。"""
    scene = bpy.context.scene
    camera_data = bpy.data.cameras.new("PreviewCamera")
    camera = bpy.data.objects.new("PreviewCamera", camera_data)
    bpy.context.collection.objects.link(camera)
    camera.location = (width * 1.5, -depth * 2.0, height * 1.3)
    direction = Vector((0.0, 0.0, height * 0.45)) - camera.location
    camera.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = camera
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "MATERIAL"
    scene.render.resolution_x = 960
    scene.render.resolution_y = 720
    scene.render.film_transparent = False
    scene.render.filepath = path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.render.render(write_still=True)


def main() -> None:
    """生成 L0/L1/L2 并输出 JSON 摘要。"""
    args = parse_args()
    os.makedirs(args.output_dir, exist_ok=True)
    reset_scene()
    mats = {
        "stone": make_material(f"mat-{args.node_key}-stone", (0.62, 0.60, 0.55, 1.0), 0.9),
        "wall": make_material(f"mat-{args.node_key}-wall", (0.55, 0.12, 0.10, 1.0), 0.85),
        "wood": make_material(f"mat-{args.node_key}-wood", (0.35, 0.20, 0.10, 1.0), 0.8),
        "roof": make_material(f"mat-{args.node_key}-roof", (0.16, 0.20, 0.24, 1.0), 0.7),
        "trim": make_material(f"mat-{args.node_key}-trim", (0.73, 0.55, 0.20, 1.0), 0.55),
    }
    lods = []
    total_h = 0.0
    for lod in (0, 1, 2):
        objects, total_h = build_lod(lod, args, mats)
        filename = f"{args.node_key}.glb" if lod == 0 else f"{args.node_key}-lod{lod}.glb"
        export_lod(lod, objects, os.path.join(args.output_dir, filename))
        lods.append({"level": lod, "file": filename, "triangles": triangle_count(objects)})
        if lod == 0 and args.preview:
            render_preview(args.preview, args.width, args.depth, args.height)
    summary = {
        "nodeKey": args.node_key,
        "widthM": args.width,
        "depthM": args.depth,
        "totalHeightM": round(total_h, 2),
        "lods": lods,
    }
    print("ASSET-TEMPLATE-SUMMARY " + json.dumps(summary, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()

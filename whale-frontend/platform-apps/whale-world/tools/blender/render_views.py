# 模型评审渲染：加载 GLB → 三视图（front/iso/top）→ PNG
# 运行：blender --background --python render_views.py -- <model.glb> <out_prefix>
import bpy
import math
import sys

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
GLB = argv[0]
PREFIX = argv[1] if len(argv) > 1 else '/tmp/model'

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

bpy.ops.import_scene.gltf(filepath=GLB)

# 自动取景：按导入对象的总包围盒定相机距离与目标高度（不再硬编码主殿尺度）
from mathutils import Vector
mins = Vector((1e9, 1e9, 1e9))
maxs = Vector((-1e9, -1e9, -1e9))
for o in bpy.data.objects:
    if o.type == 'MESH':
        for c in o.bound_box:
            p = o.matrix_world @ Vector(c)
            mins = Vector(map(min, mins, p))
            maxs = Vector(map(max, maxs, p))
center = (mins + maxs) / 2
radius = max((maxs - mins).length / 2, 0.1)
dist = radius * 2.7
print(f'[render_views] bbox center={tuple(round(v, 1) for v in center)} radius={radius:.1f}')

# 世界背景 + 阳光
world = bpy.data.worlds.new('w')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs[0].default_value = (0.62, 0.72, 0.82, 1.0)
sun = bpy.data.lights.new('sun', 'SUN')
sun.energy = 3.5
sun_o = bpy.data.objects.new('sun', sun)
scene.collection.objects.link(sun_o)
sun_o.rotation_euler = (math.radians(50), 0, math.radians(35))

cam = bpy.data.cameras.new('cam')
cam.lens = 50
cam_o = bpy.data.objects.new('cam', cam)
scene.collection.objects.link(cam_o)
scene.camera = cam_o

scene.render.resolution_x = 720
scene.render.resolution_y = 540
scene.render.image_settings.file_format = 'PNG'

views = {
    'front': (0, -dist, center.z * 0.85, 90, 0, 0),   # 正对门面（Blender -Y 侧）
    'iso': (dist * 0.72, -dist * 0.68, center.z + dist * 0.45, 0, 0, 0),
    'top': (0, 0, maxs.z + radius * 1.6, 0, 0, 0),
}
for name, (x, y, z, rx, ry, rz) in views.items():
    cam_o.location = (x, y, z)
    # 相机始终对准包围盒中心
    dirv = Vector(center) - Vector((x, y, z))
    cam_o.rotation_euler = dirv.to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = f'{PREFIX}-{name}.png'
    bpy.ops.render.render(write_still=True)
    print(f'[render_views] saved {PREFIX}-{name}.png')

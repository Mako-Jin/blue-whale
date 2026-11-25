# 批量生成殿宇变体 GLB（S9/P2 城市肌理）
#
# 运行：/d/blender/blender.exe --background --python build_variants.py -- <输出目录>
# 读 hall-variants.json 清单，一个 Blender 进程逐变体建场景导出（比逐个 CLI 快）。
# 每个 GLB 断言 ≤8k tri（与单殿 CLI 同一预算红线）。
import bpy
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.append(HERE)

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT_DIR = argv[0] if argv else '.'

# 延迟导入避免 import 时触发 build_main_hall 的 CLI 分支（其 __main__ 守卫已挡）
from build_main_hall import build_scene, export_glb  # noqa: E402

manifest = json.load(open(os.path.join(HERE, 'hall-variants.json'), encoding='utf-8'))
total = 0
for v in manifest['variants']:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tri = build_scene(v['w'], v['d'], v['k'], v['roof'], v['body'], v['col'])
    assert tri <= 8000, f"{v['file']} 三角形数 {tri} 超预算 8000"
    out = os.path.join(OUT_DIR, v['file'])
    export_glb(out)
    kb = os.path.getsize(out) / 1024
    total += tri
    print(f"[build_variants] {v['file']:22s} tris={tri:5d} {kb:6.1f}KB  <- {v.get('for', '')}")
print(f'[build_variants] done: {len(manifest["variants"])} files, {total} tris total')

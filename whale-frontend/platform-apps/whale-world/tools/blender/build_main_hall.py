# -*- coding: utf-8 -*-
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
#   - 坐标换算（bl→three，export_yup）：three=(x_b, z_b, -y_b)；
#     旋转：three rx=bl rx / three ry=bl rz / three rz=-bl ry
#
# S9/P9「城池化」重做（本版）：外轮廓一个不动，把"皮"从方块升级为古建层次——
#   ① 屋面瓦垄：庑殿顶四坡按 (u=坡向, s=垄向) 参数化，逐垄半圆凸起 + 檐口起翘，
#      脊线两侧抬高成垂脊；上层重檐同样处理（这是"琉璃顶"的辨识点）。
#   ② 汉白玉栏杆：台基顶面一圈望柱 + 栏板，南面台阶处留缺口。
#   ③ 斗拱：栌斗 + 泥道拱 + 昂 + 令拱四件一组，替代原来的单块金砖。
#   ④ 格扇门：四扇（外框 + 格心 + 裙板 + 竖棂），槛窗同构。
#   ⑤ 正脊：脊筒 + 脊瓦 + 卷尾鸱吻（三段），檐角加三只脊兽。
#   ⑥ 墙面：槛墙 + 角柱，檐下额枋加彩画线（金线两道）。
# 材质仍为 6 个（stone/body/column/roof/door/gold），DC 不变。
import bpy
import bmesh
import math
import sys
from math import cos, pi, exp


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


def _box(name, sx, sy, sz, x, y, z, material, rx=0.0, ry=0.0, rz=0.0):
    # 注意：Blender 5.2 的 transform_apply 会把 location 也烘进顶点（原点归零），
    # 导致后续再设 rotation_euler 变成绕世界原点转——鸱吻曾被甩到 ±9.7。
    # 所以这里不 apply，保留对象自身 scale（glTF 导出对 object scale 支持完好）。
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    o = bpy.context.active_object
    o.name = name
    o.scale = (sx, sy, sz)
    o.rotation_euler = (rx, ry, rz)
    o.data.materials.append(material)
    return o


def _cyl(name, r, h, x, y, z, material, seg=12):
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=h, location=(x, y, z))
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(material)
    return o


def _fix_roof_normals(mesh):
    """把屋面面片法线统一朝外上：屋面是凸曲面，外法线必与 (x, y, 0.4z) 同向。"""
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.faces.ensure_lookup_table()
    for f in bm.faces:
        c = f.calc_center_median()
        ref = (c.x, c.y, c.z * 0.4)
        if ref[0] ** 2 + ref[1] ** 2 + ref[2] ** 2 < 1e-9:
            continue
        n = f.normal
        if n.x * ref[0] + n.y * ref[1] + n.z * ref[2] < 0:
            f.normal_flip()
    bm.to_mesh(mesh)
    bm.free()


def _hip_roof(scene, name, ex, ey, rx, height, base_z, material, lift,
              n_longs=16, u_levels=5, amp=0.17, ridge_h=0.20, corner_lift=0.42,
              k=1.0, corner_span=0.55, corner_plateau=1.25):
    """庑殿顶：檐口矩形(ex,ey) → 正脊半长 rx，四坡带瓦垄。

    参数化：u ∈ [0,1] 檐→脊（举折 h=H·u^1.7 + 起翘 lift·e^-4u）；
    s ∈ [0,1] 沿檐口（垄向）。瓦垄用 1-cos 半圆截面，靠近正脊自然收薄。
    s=0 / s=1 两列抬高 ridge_h 形成垂脊；两端额外抬 corner_lift
    形成「角部起翘」——中式屋顶的剪影全靠这一翘。

    <b>三条细部幅度必须乘 k（殿身缩放）</b>：amp / ridge_h / corner_lift 原来是
    绝对米数，主殿（k=1）上比例正常，可侧殿 k=0.72、小阁 k=0.5 时同一组数值
    相对屋面宽了 2 倍——屋面檐口只有 4.5m 半宽却要翘 0.34m，四角就成了四根
    上翘的尖针（P9 走查问题③）。瓦垄间距本来就是 1.15·k，所以幅度也按 k 走，
    比例才与主殿一致。

    起翘曲线也从 c² 放缓到 c^1.6、过渡区从檐口外侧 38% 放宽到 45%：
    c² 的斜率在 c→1 处最大，视觉上最后十分之一檐口"突然"翘起，像折断的角；
    c^1.6 在中间就抬起、末端更平，是整条檐口缓缓上扬、角部最高。

    瓦垄必须按**檐口**等距排布（x = 檐口坐标），到脊部被坡面宽度裁掉（排山），
    不能按当前层宽度归一化——那样垄会呈扇形放射，像一把扇子（第二版即此）。
    超出当前坡面宽度的顶点钳到边界，外侧几条垄在脊部自然挤成排山。

    注意：不调 shade_smooth。瓦垄的辨识度全靠棱线明暗，平滑插值会把它抹成
    一块光板（第一版就是这么失败的：8cm 起伏 + 全平滑 = 完全看不出垄）。

    :return: (对象, eave_z) —— eave_z(s) 给出檐口（u=0）在垄向 s 处的高度，
             供脊兽/走兽坐上去，免得缩放后它们陷进瓦里或浮在半空。
    """
    verts, faces = [], []
    seg = 2 * n_longs  # 每条垄两段（脊/沟），保证起伏

    amp_k, ridge_k, corner_k = amp * k, ridge_h * k, corner_lift * k

    def corner_ratio(s):
        """s 处的角部权重：檐口中间 0，两端 1，过渡区宽 (1-corner_span)。

        两处整形，都是为了"翘檐角"而不是"翘针尖"：
        ① 先放大 corner_plateau 倍再钳到 1——最外侧约 20% 的檐口落到同一高度，
           形成一小段平直的上扬檐口（真实角梁抬起的样子）；
        ② 再过一遍 smoothstep，让过渡两端导数都为 0——中间不会突然折起，
           末端也不会在最后一个顶点上留一个尖。
        """
        raw = max(0.0, abs(2.0 * s - 1.0) - corner_span) / (1.0 - corner_span)
        c = min(1.0, raw * corner_plateau)
        return c * c * (3.0 - 2.0 * c)

    def add_side(axis, sign):
        base = len(verts)
        for i in range(u_levels + 1):
            u = i / u_levels
            wx = ex + (rx - ex) * u
            wy = ey * (1.0 - u)
            z0 = height * (u ** 1.7) + lift * exp(-4.0 * u)
            for j in range(seg + 1):
                s = j / seg
                wave = 0.5 - 0.5 * cos(2 * pi * n_longs * s)
                bump = amp_k * (1.0 - u) * wave
                edge = ridge_k * (1.0 - u) if (j == 0 or j == seg) else 0.0
                corner = corner_k * (1.0 - u) * corner_ratio(s)
                z = base_z + z0 + bump + edge + corner
                if axis == 'y':
                    xp = (-1.0 + 2.0 * s) * ex
                    verts.append((max(-wx, min(wx, xp)), sign * wy, z))
                else:
                    yp = (-1.0 + 2.0 * s) * ey
                    verts.append((sign * wx, max(-wy, min(wy, yp)), z))
        for i in range(u_levels):
            for j in range(seg):
                a = base + i * (seg + 1) + j
                b = a + 1
                c = a + (seg + 1) + 1
                d = a + (seg + 1)
                # 顶点序按轴向定，最终由 _fix_roof_normals 统一朝外，这里只需不自交
                faces.append((a, b, c, d))

    add_side('y', -1)   # 前坡
    add_side('y', 1)    # 后坡
    add_side('x', -1)   # 左坡
    add_side('x', 1)    # 右坡

    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    mesh.update()
    _fix_roof_normals(mesh)
    o = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(o)
    o.data.materials.append(material)

    def eave_z(s):
        """檐口（u=0）在垄向 s 处的实际高度：瓦垄起伏 + 垂脊 + 起翘。"""
        wave = 0.5 - 0.5 * cos(2 * pi * n_longs * s)
        edge = ridge_k if (s <= 1e-9 or s >= 1.0 - 1e-9) else 0.0
        return base_z + lift + amp_k * wave + edge + corner_k * corner_ratio(s)

    return o, eave_z


def _balustrade(scene, hx, hy, top_z, mat, gap_half, s):
    """台基顶面一圈汉白玉栏杆：望柱（柱身+柱头）+ 栏板；南面台阶处留缺口。"""
    post_h, panel_h = 1.02 * s, 0.66 * s
    post_w = 0.24 * s
    spacing = 2.3 * s

    def run(axis, sign, half_len):
        n = max(2, int(round(half_len * 2 / spacing)))
        pts = []
        for k in range(n + 1):
            p = (-1.0 + 2.0 * k / n) * half_len
            if axis == 'x' and sign < 0 and abs(p) < gap_half:
                pts.append(None)
            else:
                pts.append(p)
        for p in pts:
            if p is None:
                continue
            if axis == 'x':
                px, py = p, sign * hy
            else:
                px, py = sign * hx, p
            _box(f'post_{axis}{sign}_{p:.2f}', post_w, post_w, post_h,
                 px, py, top_z + post_h / 2, mat)
            # 柱头：略宽一圈，栏杆才有"望柱"的剪影
            _box(f'postcap_{axis}{sign}_{p:.2f}', post_w * 1.45, post_w * 1.45, 0.1 * s,
                 px, py, top_z + post_h + 0.05 * s, mat)
        for a, b in zip(pts, pts[1:]):
            if a is None or b is None:
                continue
            seg_len = abs(b - a) - post_w * 1.6
            if seg_len <= 0.15 * s:
                continue
            mid = (a + b) / 2
            if axis == 'x':
                _box(f'panel_{axis}{sign}_{mid:.2f}', seg_len, 0.14 * s, panel_h,
                     mid, sign * hy, top_z + panel_h / 2 + 0.04 * s, mat)
            else:
                _box(f'panel_{axis}{sign}_{mid:.2f}', 0.14 * s, seg_len, panel_h,
                     sign * hx, mid, top_z + panel_h / 2 + 0.04 * s, mat)

    run('x', -1, hx)
    run('x', 1, hx)
    run('y', -1, hy)
    run('y', 1, hy)


def _dougong(x, y, z, s, m_gold, m_col, tag):
    """一组斗拱：栌斗 → 泥道拱 → 昂（向外挑）→ 令拱。"""
    _box(f'dg_lu_{tag}', 0.62 * s, 0.52 * s, 0.34 * s, x, y, z, m_gold)
    _box(f'dg_ni_{tag}', 1.55 * s, 0.40 * s, 0.26 * s, x, y, z + 0.30 * s, m_col)
    _box(f'dg_ang_{tag}', 0.34 * s, 0.86 * s, 0.24 * s, x, y * 1.05, z + 0.52 * s, m_gold)
    _box(f'dg_ling_{tag}', 1.05 * s, 0.36 * s, 0.22 * s, x, y, z + 0.70 * s, m_gold)


def _lattice_door(cx, y, z_bottom, w_total, h, s, m_door, m_col, tag, leaves=4):
    """格扇门：外框 + 每扇（边梃 + 格心 + 裙板 + 竖棂）。"""
    _box(f'doorframe_l_{tag}', 0.20 * s, 0.30 * s, h + 0.3 * s,
         cx - w_total / 2 - 0.10 * s, y, z_bottom + h / 2, m_col)
    _box(f'doorframe_r_{tag}', 0.20 * s, 0.30 * s, h + 0.3 * s,
         cx + w_total / 2 + 0.10 * s, y, z_bottom + h / 2, m_col)
    _box(f'doorframe_t_{tag}', w_total + 0.4 * s, 0.30 * s, 0.22 * s,
         cx, y, z_bottom + h + 0.15 * s, m_col)
    lw = w_total / leaves
    for i in range(leaves):
        lx = cx - w_total / 2 + lw * (i + 0.5)
        # 边梃（深色）
        _box(f'leaf_edge_{tag}_{i}', lw * 0.92, 0.16 * s, h,
             lx, y - 0.02 * s, z_bottom + h / 2, m_door)
        # 格心：上部 55%，浅色纸绢（用 gold 提亮，远看是发亮的窗芯）
        _box(f'leaf_core_{tag}_{i}', lw * 0.74, 0.10 * s, h * 0.52,
             lx, y - 0.09 * s, z_bottom + h * 0.68, m_col)
        # 裙板：下部 38%
        _box(f'leaf_skirt_{tag}_{i}', lw * 0.80, 0.11 * s, h * 0.34,
             lx, y - 0.08 * s, z_bottom + h * 0.19, m_door)
        # 竖棂两根：格心上的细条，近看才有"格扇"
        for k in (-1, 1):
            _box(f'leaf_mull_{tag}_{i}_{k}', 0.06 * s, 0.14 * s, h * 0.50,
                 lx + k * lw * 0.19, y - 0.10 * s, z_bottom + h * 0.68, m_door)


def _ridge_with_kiss(scene, half_len, z, s, m_gold, m_door):
    """正脊：脊筒（深色）+ 脊瓦（金）+ 两端卷尾鸱吻（三段）。
    鸱吻是正脊两端向上内卷的兽头，剪影必须"厚、短、卷"——
    做细做高就变成两根羊角（第一版 0.62 宽 × 1.35 高即此）。"""
    _box('ridge_drum', half_len * 2, 0.86 * s, 0.64 * s, 0, 0, z, m_door)
    _box('ridge_tile', half_len * 2 + 0.16 * s, 0.66 * s, 0.32 * s, 0, 0, z + 0.46 * s, m_gold)
    for sx in (-1, 1):
        bx = sx * (half_len - 0.10 * s)
        # 底座：坐在脊筒端头
        _box(f'kiss_base_{sx}', 1.05 * s, 0.80 * s, 0.62 * s, bx, 0, z + 0.70 * s, m_gold)
        # 兽身：略向内倾，厚实
        _box(f'kiss_body_{sx}', 0.92 * s, 0.70 * s, 1.05 * s,
             bx - sx * 0.06 * s, 0, z + 1.40 * s, m_gold, ry=sx * 0.16)
        # 卷尾：向内上方反卷
        _box(f'kiss_tail_{sx}', 0.80 * s, 0.60 * s, 0.44 * s,
             bx - sx * 0.30 * s, 0, z + 1.88 * s, m_gold, ry=sx * 0.72)


def _roof_beasts(x, y, z, s, m_gold, tag, dir_x, dir_y):
    """檐角脊兽三只：沿垂脊方向逐级缩小。"""
    for k in range(3):
        t = k * 0.46 * s
        _box(f'beast_{tag}_{k}', 0.30 * s, 0.30 * s, (0.44 - k * 0.07) * s,
             x + dir_x * t, y + dir_y * t, z + (0.16 + k * 0.06) * s, m_gold)


def build_scene(W, D, K, roof_hex, body_hex, col_n):
    """在当前（空）场景建一座殿。W/D 逻辑尺寸、K=scale，col_n 前檐柱数。
    返回三角形数。外轮廓与 city.ts createPalace 同构（见文件头约束）。"""
    scene = bpy.context.scene
    S = K
    BASE_H, BODY_H = 2.6 * S, 6.4 * S
    w, d = W * S, D * S

    M_STONE = _mat('stone', (0.855, 0.842, 0.800), 0.88)   # 汉白玉（提亮，栏杆才白）
    M_BODY = _mat('body_red', hex_rgb(body_hex), 0.85)
    M_COL = _mat('column_red', (0.427, 0.165, 0.125), 0.8)
    M_ROOF = _mat('roof', hex_rgb(roof_hex), 0.42, 0.22)
    M_DOOR = _mat('door_dark', (0.148, 0.098, 0.070), 0.72)
    M_GOLD = _mat('gold', (0.788, 0.631, 0.227), 0.42, 0.58)

    # ---- 台基：三层逐级收进（S 级主殿；总高仍为 2.6S，对应程序化 baseTiers=3）----
    _box('base_lower', w + 9 * S, d + 9 * S, 0.91 * S, 0, 0, 0.455 * S, M_STONE)
    _box('base_middle', w + 8 * S, d + 8 * S, 0.91 * S, 0, 0, 1.365 * S, M_STONE)
    _box('base_upper', w + 7 * S, d + 7 * S, 0.78 * S, 0, 0, 2.21 * S, M_STONE)

    # ---- 汉白玉栏杆：立在台基顶面外缘内缩 0.32s，南面按台阶宽度留缺口 ----
    _balustrade(scene, (w + 7 * S) / 2 - 0.34 * S, (d + 7 * S) / 2 - 0.34 * S,
                BASE_H, M_STONE, w * 0.21 + 0.55 * S, S)

    # ---- 台阶：南向八级（Blender -Y 侧，即 three 的 +Z 门面），逐级收到台基顶 ----
    # 踏面深度必须 ≤ 级距，否则上一级会把下一级整块盖住，五级叠成一块斜坡。
    step_w = w * 0.42
    STEPS = 8
    RISE, TREAD = 0.325, 0.26
    for i in range(STEPS):
        _box(f'stair_{i}', step_w, TREAD + 0.05, RISE + 0.06,
             0, -((d + 9 * S) / 2 + 0.45 * S + (STEPS - 1 - i) * TREAD * S),
             (RISE / 2 + i * RISE) * S, M_STONE)

    # ---- 殿身 + 槛墙 + 四角柱（墙不再是纯色大板）----
    _box('body', w, d, BODY_H, 0, 0, BASE_H + BODY_H / 2, M_BODY)
    # 槛墙：下部 1/3 压深一档（用柱色，形成"石基—槛墙—槅扇"三段）
    _box('sill_wall', w + 0.12 * S, d + 0.12 * S, BODY_H * 0.30,
         0, 0, BASE_H + BODY_H * 0.15, M_COL)
    for sx in (-1, 1):
        for sy in (-1, 1):
            _box(f'corner_col_{sx}_{sy}', 0.46 * S, 0.46 * S, BODY_H,
                 sx * (w / 2 - 0.05 * S), sy * (d / 2 - 0.05 * S),
                 BASE_H + BODY_H / 2, M_COL)

    # ---- 格扇门（前脸 -Y）：四扇 + 两侧槛窗 ----
    door_h = BODY_H * 0.56
    _lattice_door(0, -(d / 2 + 0.14 * S), BASE_H + 0.10 * S, w * 0.46, door_h,
                  S, M_DOOR, M_COL, 'main', 4)
    for sx in (-1, 1):
        _box(f'window_frame_{sx}', 1.9 * S, 0.22 * S, 2.5 * S,
             sx * w * 0.33, -(d / 2 + 0.12 * S), BASE_H + BODY_H * 0.44, M_COL)
        _box(f'window_core_{sx}', 1.5 * S, 0.12 * S, 2.1 * S,
             sx * w * 0.33, -(d / 2 + 0.20 * S), BASE_H + BODY_H * 0.44, M_DOOR)
        for k in (-1, 0, 1):
            _box(f'window_bar_{sx}_{k}', 0.07 * S, 0.14 * S, 2.1 * S,
                 sx * w * 0.33 + k * 0.5 * S, -(d / 2 + 0.24 * S),
                 BASE_H + BODY_H * 0.44, M_DOOR)

    # ---- 额枋 + 彩画金线（檐下两道横线，替代大金块）----
    band_y = BASE_H + BODY_H + 0.375 * S
    _box('eave_band', w + 1.2 * S, d + 1.2 * S, 0.75 * S, 0, 0, band_y, M_COL)
    for dz in (0.20, 0.52):
        for sy in (-1, 1):
            _box(f'caihua_{dz}_{sy}', w + 1.3 * S, 0.10 * S, 0.09 * S,
                 0, sy * ((d + 1.2 * S) / 2 + 0.05 * S), band_y - 0.375 * S + dz * S, M_GOLD)

    # ---- 斗拱：每组四件（栌斗/泥道拱/昂/令拱），前后檐各 col_n 组 ----
    # 起算高度必须压在檐口之下：屋檐在 y=墙面+0.9S 处的高度约 base+0.63S，
    # 斗拱从 band_y+0.30S 起、叠到 +0.92S 就会从瓦面里戳出来（第一版满屋顶白斑即此）。
    for i in range(col_n):
        x = -w / 2 + i * w / (col_n - 1)
        for sy in (-1, 1):
            _dougong(x, sy * ((d + 1.2 * S) / 2 + 0.30 * S), band_y + 0.02 * S, S,
                     M_GOLD, M_COL, f'{i}_{sy}')

    # ---- 廊柱 + 柱础（前后两排各 colN 根，同程序化布局 round(w/3)）----
    col_r = 0.42 * S
    col_z = BASE_H + BODY_H / 2
    for i in range(col_n):
        cx = -w / 2 + i * w / (col_n - 1)
        for sy in (-1, 1):
            cy = sy * (d / 2 + 0.75 * S)
            _cyl(f'col_{i}_{sy}', col_r, BODY_H, cx, cy, col_z, M_COL, 12)
            _cyl(f'colbase_{i}_{sy}', col_r * 1.3, 0.34 * S, cx, cy, 0.17 * S, M_STONE, 12)

    # ---- 重檐屋顶：瓦垄 + 垂脊（举折曲线；檐口宽度与程序化 (w±n)*S 同口径）----
    # 细部幅度（瓦垄起伏/垂脊/起翘）统一传 k=S：侧殿与小阁的屋面尺寸按 S 缩，
    # 幅度不缩就会翘成尖针（见 _hip_roof 注释）。
    roof_base = BASE_H + BODY_H + 0.75 * S
    lower_ex, lower_ey = (w + 12 * S) / 2, (d + 12 * S) / 2
    n_low = max(8, min(26, int(round((w + 12 * S) / (1.15 * S)))))
    _, eave_z_lower = _hip_roof(
        scene, 'roof_lower', lower_ex, lower_ey, (w + 2 * S) / 2,
        2.3 * S, roof_base, M_ROOF, 0.24 * S, n_longs=n_low, u_levels=5, k=S)

    up_ex, up_ey = (w + 2 * S) * 0.43, (d + 2 * S) * 0.43
    n_up = max(6, int(n_low * 0.58))
    _hip_roof(scene, 'roof_upper', up_ex, up_ey, (w + 2 * S) * 0.31,
              2.9 * S, roof_base + 2.3 * S, M_ROOF, 0.24 * S, n_longs=n_up, u_levels=4, k=S)

    # ---- 檐角脊兽：下檐四角各三只（沿垂脊方向向内上方排开）----
    # 坐高必须取"该点檐口实际瓦面高度"：起翘随 k 缩放后，固定写死的高度
    # 在 k=0.5 的小阁上会让脊兽浮在半空、在 k=1 的主殿上又陷进瓦里。
    for sx in (-1, 1):
        for sy in (-1, 1):
            bx, by = sx * (lower_ex - 0.55 * S), sy * (lower_ey - 0.55 * S)
            # 脊兽站在前/后坡靠近角部的位置，垄向参数按 x 取（前坡的 s 沿 x）。
            # 它在檐口内侧 0.55S 处，实际瓦面比檐口略高（举折），差 ~1cm，忽略。
            s_beast = (bx / lower_ex + 1.0) / 2.0 if lower_ex > 1e-6 else 0.0
            z_corner = eave_z_lower(min(1.0, max(0.0, s_beast)))
            _roof_beasts(bx, by, z_corner, S, M_GOLD, f'{sx}_{sy}', -sx * 0.60, -sy * 0.60)

    # ---- 正脊 + 鸱吻 ----
    ridge_z = roof_base + 2.3 * S + 2.9 * S + 0.31 * S
    _ridge_with_kiss(scene, (w + 2 * S) * 0.31, ridge_z, S, M_GOLD, M_DOOR)

    tri = 0
    for o in bpy.data.objects:
        if o.type == 'MESH':
            tri += sum(len(p.vertices) - 2 for p in o.data.polygons)
    return tri


def _merge_by_material():
    """导出前按材质把网格合并成 6 个对象。

    逐件 box 建出来的 200 多个对象会让 GLB 里塞满节点与 primitive：
    文件从 77KB 涨到 395KB（5 倍），首屏要多吃 6MB 下载。
    前端 loadModelBatch 本来就按材质 mergeGeometries，这里先合并不改渲染结果。
    """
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


def export_glb(out):
    _merge_by_material()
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

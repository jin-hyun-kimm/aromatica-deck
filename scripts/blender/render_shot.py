"""SPEC §5.7 — Blender 프리렌더 파이프라인.

실시간 3D와 같은 병(bottleProfile.json), 같은 라벨(label.png), 같은 카메라(shots.json)로
Cycles 렌더를 만든다. 결과 PNG는 scripts/blender/render/{shot}/ 에 쌓이고,
`npm run frames -- {shot}` 으로 WebP 시퀀스(public/assets/frames/{shot}/)로 내보낸다.

사용:
  blender -b -P scripts/blender/render_shot.py -- --shot squeeze [--preview] [--samples 128] [--frames 1,20]
  blender -b -P scripts/blender/render_shot.py -- --shot hero         # 정면 스틸 1장 (포스터·확인용)

--preview: 960×540, 32 samples (연출 확인용). 확정 후 옵션 없이 본 렌더.
좌표 변환: three (x, y, z) → Blender (x, -z, y)
"""
import bpy
import bmesh
import json
import math
import os
import sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []


def arg(name, default=None):
    if f"--{name}" in argv:
        i = argv.index(f"--{name}")
        return argv[i + 1] if i + 1 < len(argv) and not argv[i + 1].startswith("--") else True
    return default


SHOT = arg("shot", "squeeze")
PREVIEW = bool(arg("preview", False))
SAMPLES = int(arg("samples", 32 if PREVIEW else 160))
FRAMES = arg("frames", None)

P = json.load(open(os.path.join(HERE, "bottleProfile.json")))
S = json.load(open(os.path.join(HERE, "shots.json")))
H = S["bottleHeight"]


def B(v):  # three → blender
    return Vector((v[0], -v[2], v[1]))


def hex_rgb(h):
    h = h.lstrip("#")
    srgb = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb) + (1.0,)


def smooth(x, a, b):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def radius_at(y):
    pts = P["bottle"]
    for i in range(1, len(pts)):
        r0, y0 = pts[i - 1]
        r1, y1 = pts[i]
        if y0 <= y <= y1:
            return r0 + (r1 - r0) * (y - y0) / max(1e-6, y1 - y0)
    return pts[-1][0]


# ───────────────────────── 장면 초기화 ─────────────────────────
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
try:
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    scene.cycles.device = "GPU"
except Exception as e:  # Metal이 없으면 CPU
    print("[render] GPU 사용 불가, CPU로 렌더", e)
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 12
scene.cycles.transmission_bounces = 12
scene.cycles.transparent_max_bounces = 12
scene.render.resolution_x = 960 if PREVIEW else 1920
scene.render.resolution_y = 540 if PREVIEW else 1080
scene.render.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "Standard"  # 배경색이 웹(#0F1A14)과 정확히 같도록
scene.view_settings.look = "None"

world = bpy.data.worlds.new("bg")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = hex_rgb(S["background"])
world.node_tree.nodes["Background"].inputs[1].default_value = 1.0


# ───────────────────────── 재질 ─────────────────────────
def principled(name, **kw):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    for k, v in kw.items():
        if k in bsdf.inputs:
            bsdf.inputs[k].default_value = v
    return m, bsdf


glass, _ = principled("PET", **{"Base Color": (1, 1, 1, 1), "Roughness": 0.04, "IOR": 1.5, "Transmission Weight": 1.0})

liquid, lb = principled(
    "Liquid", **{"Base Color": hex_rgb("#FBF8DC"), "Roughness": 0.05, "IOR": 1.34, "Transmission Weight": 1.0}
)
vol = liquid.node_tree.nodes.new("ShaderNodeVolumeAbsorption")
vol.inputs["Color"].default_value = hex_rgb("#DCD47A")
vol.inputs["Density"].default_value = 0.55
liquid.node_tree.links.new(vol.outputs[0], liquid.node_tree.nodes["Material Output"].inputs["Volume"])

drop_mat, _ = principled(
    "Drop", **{"Base Color": hex_rgb("#F6F1C4"), "Roughness": 0.02, "IOR": 1.36, "Transmission Weight": 1.0}
)
pump_mat, _ = principled("Pump", **{"Base Color": hex_rgb("#16703E"), "Roughness": 0.32, "Coat Weight": 0.5})

label_mat, label_bsdf = principled("Label", **{"Roughness": 0.42})
tex = label_mat.node_tree.nodes.new("ShaderNodeTexImage")
tex.image = bpy.data.images.load(os.path.join(HERE, "label.png"))
label_mat.node_tree.links.new(tex.outputs["Color"], label_bsdf.inputs["Base Color"])


# ───────────────────────── 형상 ─────────────────────────
def lathe(name, pts, segs=96, scale_r=1.0, mat=None, cap_top=False):
    """pts: [[r, y], ...] 정규화 → 높이 H. Blender Z가 위."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = []
    for r, y in pts:
        ring = []
        for i in range(segs):
            a = 2 * math.pi * i / segs
            ring.append(bm.verts.new((r * H * scale_r * math.cos(a), r * H * scale_r * math.sin(a), y * H)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        for i in range(segs):
            j = (i + 1) % segs
            try:
                bm.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
            except ValueError:
                pass
    if cap_top:
        bm.faces.new(rings[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    if mat:
        ob.data.materials.append(mat)
    return ob


root = bpy.data.objects.new("Bottle", None)
bpy.context.collection.objects.link(root)

shell = lathe("Shell", P["bottle"], mat=glass)
shell.parent = root
# 두께감: 안쪽 면을 Solidify로
mod = shell.modifiers.new("thick", "SOLIDIFY")
mod.thickness = 0.02

level = P["liquidTop"]
liq_pts = [[r * 0.955, y] for r, y in P["bottle"] if y <= level] + [[radius_at(level) * 0.955, level], [0, level]]
liq = lathe("Liquid", liq_pts, segs=72, mat=liquid)
liq.parent = root

split = 0.845
lower = [p for p in P["pump"] if p[1] <= split]
upper = [p for p in P["pump"] if p[1] >= split]
stem_r = next((r for r, y in upper if y > split + 0.01), 0.029)
collar = lathe("Collar", lower + [[0, lower[-1][1]]], segs=64, mat=pump_mat)
collar.parent = root
head = bpy.data.objects.new("PumpHead", None)
bpy.context.collection.objects.link(head)
head.parent = root
head_mesh = lathe("Head", [[0, split - 0.05], [stem_r, split - 0.05]] + upper, segs=64, mat=pump_mat)
head_mesh.parent = head
nz = P["nozzle"]
bpy.ops.mesh.primitive_cube_add(size=1)
noz = bpy.context.active_object
noz.name = "Nozzle"
noz.scale = (nz["reach"] * H, (nz["top"] - nz["bottom"]) * H * 0.9, (nz["top"] - nz["bottom"]) * H * 0.9)
noz.location = B([-nz["reach"] * H / 2, (nz["top"] + nz["bottom"]) / 2 * H - 0.01, 0])
bev = noz.modifiers.new("bevel", "BEVEL")
bev.width = 0.03
bev.segments = 4
noz.data.materials.append(pump_mat)
noz.parent = head

# 라벨: 정면(-Y) 기준 호. three와 같은 R·θ
lab = P["label"]
R = radius_at((lab["top"] + lab["bottom"]) / 2) * H * 1.006
theta = 2 * math.asin(min(0.98, lab["width"] * H / 2 / R))
me = bpy.data.meshes.new("Label")
bm = bmesh.new()
uv = bm.loops.layers.uv.new()
cols, rows = 48, 1
grid = []
for row in range(rows + 1):
    z = (lab["bottom"] + (lab["top"] - lab["bottom"]) * row / rows) * H
    line = []
    for c in range(cols + 1):
        t = -theta / 2 + theta * c / cols
        line.append(bm.verts.new((R * math.sin(t), -R * math.cos(t), z)))
    grid.append(line)
for row in range(rows):
    for c in range(cols):
        f = bm.faces.new((grid[row][c], grid[row][c + 1], grid[row + 1][c + 1], grid[row + 1][c]))
        for lp, (uu, vv) in zip(f.loops, [(c, row), (c + 1, row), (c + 1, row + 1), (c, row + 1)]):
            lp[uv].uv = (uu / cols, vv / rows)
bm.to_mesh(me)
bm.free()
for p in me.polygons:
    p.use_smooth = True
label_ob = bpy.data.objects.new("Label", me)
bpy.context.collection.objects.link(label_ob)
label_ob.data.materials.append(label_mat)
label_ob.parent = root

# 물방울 (위가 뾰족한 lathe)
drop_pts = []
for i in range(33):
    t = i / 32
    a = t * math.pi
    r = math.sin(a) * (1 - 0.55 * t**2.2)
    drop_pts.append([max(1e-4, r) / H, (-math.cos(a) * 1.15) / H])
drop = lathe("Drop", drop_pts, segs=48, mat=drop_mat)
drop.hide_render = True

# ───────────────────────── 조명 (실시간 Lightformer와 같은 배치) ─────────────────────────
def area(name, loc, rot, size, energy, color=(1, 1, 1)):
    l = bpy.data.lights.new(name, "AREA")
    l.shape = "RECTANGLE"
    l.size, l.size_y = size
    l.energy = energy
    l.color = color
    ob = bpy.data.objects.new(name, l)
    bpy.context.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = rot
    return ob


area("Top", B([0, 6, -1]), (0, 0, 0), (10, 3), 900)
area("StripL", B([-5, 1.5, 1.5]), (math.radians(90), 0, math.radians(-90)), (1.1, 7), 1400, (0.95, 0.97, 0.92))
area("StripR", B([5, 1.5, 1]), (math.radians(90), 0, math.radians(90)), (0.9, 7), 1100, (1.0, 0.95, 0.86))
area("Front", B([0, 1.5, 6]), (math.radians(90), 0, 0), (6, 4), 500, (0.86, 0.9, 0.78))

# 백라이트: 병 뒤 방사형 발광판 (웹의 BackGlow와 같은 역할)
bpy.ops.mesh.primitive_plane_add(size=1, location=B([0, 1.6, -3]), rotation=(math.radians(90), 0, 0))
glow = bpy.context.active_object
glow.scale = (12, 9, 1)
gm = bpy.data.materials.new("Glow")
gm.use_nodes = True
nt = gm.node_tree
nt.nodes.clear()
out = nt.nodes.new("ShaderNodeOutputMaterial")
em = nt.nodes.new("ShaderNodeEmission")
grad = nt.nodes.new("ShaderNodeTexGradient")
grad.gradient_type = "SPHERICAL"
mapn = nt.nodes.new("ShaderNodeMapping")
mapn.inputs["Scale"].default_value = (2.0, 2.3, 1)
texc = nt.nodes.new("ShaderNodeTexCoord")
ramp = nt.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color = hex_rgb(S["background"])
ramp.color_ramp.elements[1].color = hex_rgb("#7E7C45")
nt.links.new(texc.outputs["Object"], mapn.inputs["Vector"])
nt.links.new(mapn.outputs["Vector"], grad.inputs["Vector"])
nt.links.new(grad.outputs["Fac"], ramp.inputs["Fac"])
nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
nt.links.new(em.outputs[0], out.inputs[0])
glow.data.materials.append(gm)

# ───────────────────────── 카메라 ─────────────────────────
cam_data = bpy.data.cameras.new("Cam")
cam_data.sensor_fit = "VERTICAL"
cam_data.angle_y = math.radians(S["fov"])
cam = bpy.data.objects.new("Cam", cam_data)
bpy.context.collection.objects.link(cam)
scene.camera = cam
target = bpy.data.objects.new("Target", None)
bpy.context.collection.objects.link(target)
trk = cam.constraints.new("TRACK_TO")
trk.target = target
trk.track_axis = "TRACK_NEGATIVE_Z"
trk.up_axis = "UP_Y"

hero = S["hero"]
tip = [-nz["reach"] * H, nz["bottom"] * H - 0.02, 0.0]


def set_squeeze(s):
    """WorldCanvas.tsx CameraRig / scenes.tsx SqueezeDrop 과 같은 수식"""
    k = smooth(s, 0, 0.42)
    fall = smooth(s, 0.6, 1)
    sq = [tip[0], tip[1] - fall * 0.55, tip[2]]
    t = [lerp(hero["target"][i], sq[i], k) for i in range(3)]
    sq_pos = [sq[0] + 0.15, sq[1] + 0.12, 1.9 - fall * 0.6]
    p = [lerp(hero["pos"][i], sq_pos[i], k) for i in range(3)]
    cam.location = B(p)
    target.location = B(t)
    press = smooth(s, 0.1, 0.24) * (1 - smooth(s, 0.3, 0.46))
    head.location = (0, 0, -press * 0.055 * H)
    if s <= 0.28:
        drop.hide_render = True
    else:
        drop.hide_render = False
        grow = smooth(s, 0.28, 0.6)
        size = 0.012 + grow * 0.075 + fall * fall * 0.9
        drop.location = B([tip[0], tip[1] - size * 1.1 - fall * 0.55, tip[2] + fall * fall * 1.05])
        drop.scale = (size, size, size * (1 + grow * 0.35 - fall * 0.3))


# ───────────────────────── 렌더 ─────────────────────────
out_dir = os.path.join(HERE, "render", SHOT + ("-preview" if PREVIEW else ""))
os.makedirs(out_dir, exist_ok=True)

if SHOT == "hero":
    set_squeeze(0)
    scene.render.filepath = os.path.join(out_dir, "0001.png")
    bpy.ops.render.render(write_still=True)
    n = 1
elif SHOT == "squeeze":
    n = round(S["squeeze"]["seconds"] * S["squeeze"]["fps"])
    first, last = 1, n
    if FRAMES:
        first, last = [int(x) for x in str(FRAMES).split(",")]
    for f in range(first, last + 1):
        set_squeeze((f - 1) / (n - 1))
        scene.render.filepath = os.path.join(out_dir, f"{f:04d}.png")
        bpy.ops.render.render(write_still=True)
        print(f"[render] {SHOT} {f}/{n}", flush=True)
else:
    raise SystemExit(f"알 수 없는 shot: {SHOT}")

json.dump({"count": n, "ext": "webp", "pad": 4, "fps": S["squeeze"]["fps"]}, open(os.path.join(out_dir, "index.json"), "w"))
print(f"[render] 완료 → {out_dir}")

"""
Shared Blender helpers for SinoTicket's 3D objects.

Everything in the app that looks 3D is modelled and rendered by these scripts, so any object can be
changed and rendered again:

    /Applications/Blender.app/Contents/MacOS/Blender -b -P design/3d/ticket.py -- out/folder

One material language for every object: thick matte paper and card, one colour per object, soft light.
The colours are the app's ticket papers (theme/tokens.ts); keep the two lists the same.
"""
import json
import math
import os
import sys

import bpy
from mathutils import Vector

# The ticket papers. Same values as theme/tokens.ts.
PAPER = {
    "azur": "#4B8BFF",
    "soleil": "#FFC21F",
    "tomate": "#FF6A4D",
    "rose": "#FF77B7",
    "pelouse": "#43CF7C",
    "lilas": "#B99BFF",
}
INK = "#16141A"
WHITE = "#F4F4F6"
HERE = os.path.dirname(os.path.abspath(__file__))


def out_dir():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    path = os.path.abspath(args[0]) if args else os.path.join(HERE, "out")
    os.makedirs(path, exist_ok=True)
    return path


def flags():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    return args[1:]


def linear(hex_colour):
    """sRGB hex -> linear RGB, because Blender lights in linear colour."""
    h = hex_colour.lstrip("#")
    rgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]


def mix(hex_a, hex_b, t):
    a = [int(hex_a.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)]
    b = [int(hex_b.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)]
    return "#" + "".join(f"{round(x + (y - x) * t):02X}" for x, y in zip(a, b))


# ---------------------------------------------------------------- scene

def reset(width=1200, height=1200, samples=160, transparent=True, exposure=0.0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "METAL"
    s.cycles.device = "GPU"
    s.cycles.samples = samples
    s.cycles.use_adaptive_sampling = True
    s.cycles.adaptive_threshold = 0.015
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 6
    s.cycles.diffuse_bounces = 4
    s.render.film_transparent = transparent
    s.render.resolution_x, s.render.resolution_y = width, height
    s.render.resolution_percentage = 100
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    # "Standard" keeps our paper colours true; the filmic views grey them down.
    s.view_settings.view_transform = "Standard"
    s.view_settings.look = "None"
    s.view_settings.exposure = exposure
    world = bpy.data.worlds.new("World")
    s.world = world
    world.use_nodes = True
    return s


def world_light(strength=0.55, colour="#FFFFFF"):
    bg = bpy.context.scene.world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (*linear(colour), 1)
    bg.inputs[1].default_value = strength


def area(name, location, target=(0, 0, 0), size=4.0, power=400, colour="#FFFFFF", spread=180):
    data = bpy.data.lights.new(name, "AREA")
    data.shape = "DISK"
    data.size = size
    data.energy = power
    data.color = linear(colour)
    data.spread = math.radians(spread)
    ob = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(ob)
    ob.location = location
    aim(ob, target)
    return ob


def aim(ob, target):
    direction = Vector(target) - Vector(ob.location)
    ob.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def camera(location, target=(0, 0, 0), lens=70, ortho=None):
    data = bpy.data.cameras.new("Camera")
    if ortho:
        data.type = "ORTHO"
        data.ortho_scale = ortho
    else:
        data.lens = lens
    ob = bpy.data.objects.new("Camera", data)
    bpy.context.collection.objects.link(ob)
    ob.location = location
    aim(ob, target)
    bpy.context.scene.camera = ob
    return ob


def bounds(root):
    """World-space corners of everything under root."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    todo = [root]
    while todo:
        ob = todo.pop()
        todo += list(ob.children)
        if ob.type != "MESH":
            continue
        for c in ob.evaluated_get(dg).bound_box:
            w = ob.matrix_world @ Vector(c)
            for i in range(3):
                lo[i], hi[i] = min(lo[i], w[i]), max(hi[i], w[i])
    return lo, hi


def frame(root, turn=-28, height=16, lens=85, margin=1.12, lift=0.0):
    """Point a camera at root so it fills the picture. turn and height are degrees around and above it."""
    lo, hi = bounds(root)
    mid = (lo + hi) / 2 + Vector((0, 0, lift))
    radius = (hi - lo).length / 2
    r = bpy.context.scene.render
    short = min(1.0, r.resolution_y / r.resolution_x) if r.resolution_x >= r.resolution_y else 1.0
    half = math.atan(18 / lens * short)
    dist = radius * margin / math.sin(half)
    a, b = math.radians(turn - 90), math.radians(height)
    at = mid + Vector((math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b))) * dist
    return camera(at, mid, lens)


def studio(key=620, fill=150, rim=420, ambient=0.42, scale=1.0):
    """
    Soft daylight from the upper left, a wide fill, and a light behind that draws the edges.
    Calibrated so that a card facing the camera comes out in exactly its own paper colour.
    """
    world_light(ambient)
    k = scale
    area("key", (-4.5 * k, -5.5 * k, 7.5 * k), size=4.5 * k, power=key * k * k)
    area("fill", (6 * k, -5 * k, 2.5 * k), size=7 * k, power=fill * k * k)
    area("rim", (3.5 * k, 6 * k, 5 * k), size=3.5 * k, power=rim * k * k)


# ---------------------------------------------------------------- materials

def paper(name, colour, rough=0.62, grain=0.012, coat=0.0, scale=160):
    """Matte card with a very fine tooth."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*linear(colour), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Specular IOR Level"].default_value = 0.35
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.25
    if grain:
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = scale
        noise.inputs["Detail"].default_value = 3
        coords = nt.nodes.new("ShaderNodeTexCoord")
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.35
        bump.inputs["Distance"].default_value = grain
        nt.links.new(coords.outputs["Object"], noise.inputs["Vector"])
        nt.links.new(noise.outputs["Fac"] if "Fac" in noise.outputs else noise.outputs[0], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m


def printed(name="ink"):
    """Black ink on paper: no shine at all, or it turns grey under the lights."""
    m = paper(name, "#0C0B0F", rough=1.0, grain=0)
    m.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.0
    return m


def ink_picture(ink, name="photo"):
    """A photograph printed in ink. `ink` is a numpy array from 0 (bare paper) to 1, the first row at the top."""
    h, w = ink.shape
    image = bpy.data.images.new(name, w, h, float_buffer=True)
    image.colorspace_settings.name = "Non-Color"
    image.pixels.foreach_set(ink[::-1, :, None].repeat(4, 2).astype("float32").ravel())
    m = printed(name)
    nt = m.node_tree
    picture = nt.nodes.new("ShaderNodeTexImage")
    picture.image = image
    nt.links.new(picture.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Alpha"])
    return m


def gloss(name, colour, rough=0.22, metal=0.0, coat=0.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*linear(colour), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.08
    return m


def chrome(name="chrome"):
    """
    Bright steel for small parts. There is no room around our objects that it could mirror, so it is painted
    the way an illustrator does it: light from above, a dark horizon, a pale floor.
    """
    m = gloss(name, "#0A0A0C", rough=0.18, metal=0.0, coat=0.6)
    nt = m.node_tree
    normal = nt.nodes.new("ShaderNodeNewGeometry")
    split = nt.nodes.new("ShaderNodeSeparateXYZ")
    lean = nt.nodes.new("ShaderNodeMath")
    lean.operation = "MULTIPLY_ADD"
    lean.inputs[1].default_value, lean.inputs[2].default_value = -0.55, 0.0
    add = nt.nodes.new("ShaderNodeMath")
    unit = nt.nodes.new("ShaderNodeMapRange")
    unit.inputs["From Min"].default_value, unit.inputs["From Max"].default_value = -1.1, 1.1
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements.remove(ramp.color_ramp.elements[1])
    for at, colour in ((0.0, "#8D93A3"), (0.3, "#DDE1EA"), (0.44, "#5C606C"), (0.52, "#3B3E47"), (0.6, "#F5F7FB"), (0.8, "#C3C8D3"), (1.0, "#FFFFFF")):
        e = ramp.color_ramp.elements[0] if at == 0 else ramp.color_ramp.elements.new(at)
        e.color = (*linear(colour), 1)
    b = nt.nodes["Principled BSDF"]
    nt.links.new(normal.outputs["Normal"], split.inputs[0])
    nt.links.new(split.outputs["X"], lean.inputs[0])
    nt.links.new(split.outputs["Z"], add.inputs[0])
    nt.links.new(lean.outputs[0], add.inputs[1])
    nt.links.new(add.outputs[0], unit.inputs["Value"])
    nt.links.new(unit.outputs[0], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 0.92
    return m


def glow(name, colour, strength=4.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*linear(colour), 1)
    b.inputs["Emission Color"].default_value = (*linear(colour), 1)
    b.inputs["Emission Strength"].default_value = strength
    return m


def dress(ob, *materials):
    ob.data.materials.clear()
    for m in materials:
        ob.data.materials.append(m)
    return ob


# ---------------------------------------------------------------- shapes

def link(ob):
    bpy.context.collection.objects.link(ob)
    return ob


def smooth(ob, angle=35):
    for p in ob.data.polygons:
        p.use_smooth = True
    if hasattr(ob.data, "set_sharp_from_angle"):
        ob.data.set_sharp_from_angle(angle=math.radians(angle))
    return ob


def bevel(ob, width=0.03, segments=4):
    m = ob.modifiers.new("Bevel", "BEVEL")
    m.width = width
    m.segments = segments
    m.limit_method = "ANGLE"
    m.angle_limit = math.radians(40)
    m.harden_normals = False
    return ob


def slab(points, thickness, name="slab", holes=(), edge=0.03, resolution=1):
    """A flat outline (list of x, y) made into a thick card with softly rounded edges."""
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "2D"
    curve.fill_mode = "BOTH"
    curve.extrude = max(0.0001, thickness / 2 - edge)
    curve.bevel_depth = edge
    curve.bevel_resolution = 4
    curve.offset = -edge
    for ring in (points, *holes):
        sp = curve.splines.new("POLY")
        sp.points.add(len(ring) - 1)
        for p, (x, y) in zip(sp.points, ring):
            p.co = (x, y, 0, 1)
        sp.use_cyclic_u = True
    ob = link(bpy.data.objects.new(name, curve))
    return to_mesh(ob)


def to_mesh(ob):
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    new = bpy.data.objects.new(ob.name, mesh)
    new.matrix_world = ob.matrix_world.copy()
    bpy.context.collection.objects.link(new)
    old = ob.data
    bpy.data.objects.remove(ob)
    if isinstance(old, bpy.types.Curve):
        bpy.data.curves.remove(old)
    return smooth(new)


def cut(ob, cutters, soften=0.0):
    """Subtract objects from ob for good (so ob can be moved freely afterwards)."""
    for c in cutters:
        m = ob.modifiers.new("cut", "BOOLEAN")
        m.operation = "DIFFERENCE"
        m.solver = "EXACT"
        m.object = c
    if soften:
        bevel(ob, soften, 3)
    new = to_mesh(ob)
    for c in cutters:
        bpy.data.objects.remove(c)
    return new


def arc(cx, cy, r, start, end, n=24):
    """Points along an arc, angles in degrees, both ends included."""
    a, b = math.radians(start), math.radians(end)
    return [(cx + r * math.cos(a + (b - a) * i / n), cy + r * math.sin(a + (b - a) * i / n)) for i in range(n + 1)]


def circle(cx, cy, r, n=48):
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def text(body, size=1.0, depth=0.02, font=None, align="CENTER", name="text", edge=0.0):
    curve = bpy.data.curves.new(name, "FONT")
    curve.body = body
    curve.size = size
    curve.extrude = depth
    curve.bevel_depth = edge
    curve.align_x = align
    curve.align_y = "CENTER"
    if font:
        curve.font = bpy.data.fonts.load(font)
    ob = link(bpy.data.objects.new(name, curve))
    return to_mesh(ob)


_metrics = None


def poster(line, width, height, depth=0.01, name="poster"):
    """
    One line of poster type: exactly `width` wide with letters exactly `height` tall.
    The same trick as the app's <PosterTitle>: pick the cut of the font that is already nearly that wide.
    """
    global _metrics
    fonts = os.path.join(HERE, "..", "..", "assets", "fonts")
    _metrics = _metrics or json.load(open(os.path.join(HERE, "..", "..", "theme", "poster-metrics.json")))

    def natural(cut_name):
        m = _metrics[cut_name]
        w = sum(m["a"].get(c, m["a"]["O"]) for c in line) + sum(m["k"].get(line[i:i + 2], 0) for i in range(len(line) - 1))
        return w / 1350                                       # width when the letters are 1 tall

    best = min(_metrics, key=lambda k: abs(math.log(natural(k) * height / width)))
    ob = text(line, 1.0, depth, os.path.join(fonts, f"Poster-{best}.ttf"), name=name)
    bpy.context.view_layer.update()
    ob.scale = (width / ob.dimensions.x, height / ob.dimensions.y, 1)
    return ob


def empty(name="pivot", location=(0, 0, 0)):
    ob = bpy.data.objects.new(name, None)
    ob.location = location
    return link(ob)


def parent(child, to):
    child.parent = to
    return child


def lathe(profile, name="lathe", segments=96):
    """Spin a profile [(radius, z), ...] around Z."""
    verts, faces = [], []
    n = len(profile)
    for s in range(segments):
        a = 2 * math.pi * s / segments
        for r, z in profile:
            verts.append((r * math.cos(a), r * math.sin(a), z))
    for s in range(segments):
        t = (s + 1) % segments
        for i in range(n - 1):
            faces.append((s * n + i, t * n + i, t * n + i + 1, s * n + i + 1))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    ob = link(bpy.data.objects.new(name, mesh))
    m = ob.modifiers.new("Weld", "WELD")
    m.merge_threshold = 0.0005
    return smooth(ob, 50)


def box(size, location=(0, 0, 0), name="box", edge=0.05, segments=5):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    ob = bpy.context.object
    ob.name = name
    ob.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if edge:
        bevel(ob, edge, segments)
    return smooth(ob, 40)


def cylinder(radius, depth, location=(0, 0, 0), rotation=(0, 0, 0), name="cylinder", edge=0.02, vertices=96):
    bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=depth, location=location, rotation=rotation, vertices=vertices)
    ob = bpy.context.object
    ob.name = name
    if edge:
        bevel(ob, edge, 4)
    return smooth(ob, 40)


def sphere(radius, location=(0, 0, 0), name="sphere", segments=96, rings=48):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, location=location, segments=segments, ring_count=rings)
    ob = bpy.context.object
    ob.name = name
    return smooth(ob, 180)


def tube(points, radius, name="tube", cyclic=False, resolution=12):
    """A round tube that follows points (x, y, z)."""
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 8
    curve.resolution_u = resolution
    curve.use_fill_caps = True
    sp = curve.splines.new("NURBS" if len(points) > 3 else "POLY")
    sp.points.add(len(points) - 1)
    for p, co in zip(sp.points, points):
        p.co = (*co, 1)
    sp.use_cyclic_u = cyclic
    if sp.type == "NURBS":
        sp.use_endpoint_u = not cyclic
        sp.order_u = 4
    return to_mesh(link(bpy.data.objects.new(name, curve)))


def ground(z=0.0, size=60):
    """Catches shadows only, so an object can stand on any colour in the app."""
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, z))
    ob = bpy.context.object
    ob.name = "ground"
    ob.is_shadow_catcher = True
    return ob


# ---------------------------------------------------------------- render

def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("rendered", path)

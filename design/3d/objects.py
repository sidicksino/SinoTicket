"""
The objects of SinoTicket, each one a function that builds it at the origin and returns its pivot.
Card and paper only: the same material family as the ticket, so they all belong together.
"""
import json
import math
import os

import bpy
import numpy as np
from lib import (
    HERE, INK, PAPER, WHITE, arc, bevel, box, chrome, circle, cut, cylinder, dress, empty, glow, gloss, lathe, link, mix,
    paper, parent, poster, printed, slab, smooth, sphere, to_mesh, tube,
)


def group(name, *parts):
    pivot = empty(name)
    for p in parts:
        parent(p, pivot)
    return pivot


def ring(radius, thickness, location=(0, 0, 0), rotation=(0, 0, 0), name="ring"):
    bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=thickness, location=location, rotation=rotation,
                                     major_segments=128, minor_segments=20)
    ob = bpy.context.object
    ob.name = name
    return smooth(ob, 180)


# ---------------------------------------------------------------- the monument of Place de la Nation, N'Djamena

def arch(leg=WHITE, globe=PAPER["soleil"], land=PAPER["tomate"], base=WHITE):
    height, half = 6.4, 2.55
    n = 96
    verts, faces = [], []
    for i in range(n + 1):
        t = i / n * 2 - 1                                      # -1 left foot, 0 top, 1 right foot
        a = abs(t)
        x = half * math.copysign(a ** 0.86, t)
        z = height * (1 - a ** 2.35)
        e = 1e-3
        a2 = min(1, a + e)
        dx = half * (a2 ** 0.86 - a ** 0.86) / e if a > 0 else half
        dz = height * ((1 - a2 ** 2.35) - (1 - a ** 2.35)) / e
        l = math.hypot(dx, dz) or 1
        nx, nz = (-dz / l, dx / l)                              # points outwards
        nx = math.copysign(nx, t) if a > 0 else 0
        w = 0.2 + 0.24 * a ** 1.3                              # half width, heavier at the feet
        d = 0.26 + 0.22 * a ** 1.3                             # half depth
        for sx, sy in ((1, 1), (1, -1), (-1, -1), (-1, 1)):
            verts.append((x + nx * w * sx, d * sy, z + nz * w * sx))
    for i in range(n):
        for k in range(4):
            faces.append((i * 4 + k, i * 4 + (k + 1) % 4, (i + 1) * 4 + (k + 1) % 4, (i + 1) * 4 + k))
    faces += [(3, 2, 1, 0), (n * 4, n * 4 + 1, n * 4 + 2, n * 4 + 3)]
    mesh = bpy.data.meshes.new("arch")
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    legs = link(bpy.data.objects.new("arch", mesh))
    bpy.context.view_layer.objects.active = legs
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    bevel(legs, 0.05, 4)
    smooth(legs, 40)
    dress(legs, paper("arch", leg))

    red = paper("spire", land)
    ball = dress(sphere(0.3, (0, 0, height + 0.36), "ball"), red)
    spike = dress(cone(0.09, 1.25, (0, 0, height + 1.1)), red)
    parts = [legs, ball, spike]

    # the globe under the arch: rings of latitude and longitude, with the land laid on them
    r, gz = 1.12, 1.62
    white = paper("globe", mix(globe, "#FFFFFF", 0.55))
    for lat in (-60, -30, 0, 30, 60):
        k = math.radians(lat)
        parts.append(dress(ring(r * math.cos(k), 0.022, (0, 0, gz + r * math.sin(k))), white))
    for lon in range(0, 180, 30):
        parts.append(dress(ring(r, 0.022, (0, 0, gz), (math.radians(90), 0, math.radians(lon))), white))
    core = dress(sphere(r * 0.94, (0, 0, gz), "core"), paper("core", globe))
    parts.append(core)
    parts.append(dress(continents(r * 1.012, (0, 0, gz), 0.055, turn=-18), red))
    parts.append(dress(cone(0.05, 0.9, (0, 0, gz + r + 0.42)), red))
    plate = paper("plate", base)
    parts.append(dress(cylinder(0.78, 0.3, (0, 0, 0.32), edge=0.05), plate))
    parts.append(dress(box((7.0, 3.0, 0.22), (0, 0, 0.06), "step1", 0.05), plate))
    parts.append(dress(box((7.8, 3.7, 0.22), (0, 0, -0.16), "step2", 0.05), plate))
    return group("arch", *parts)


def cone(radius, depth, location):
    bpy.ops.mesh.primitive_cone_add(radius1=radius, radius2=0.012, depth=depth, location=location, vertices=48)
    return smooth(bpy.context.object, 60)


def continents(radius, centre, thickness, turn=0):
    """The land of the world (Natural Earth, public domain) laid on a sphere as a thick sheet of card."""
    data = json.load(open(os.path.join(HERE, "land-110m.json")))
    polys = []
    for f in data["features"]:
        g = f["geometry"]
        for p in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]):
            polys.append(np.array(p[0]))
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=7, radius=1)
    ball = bpy.context.object
    me = ball.data
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    idx = np.empty(len(me.polygons) * 3, dtype=int)
    me.polygons.foreach_get("vertices", idx)
    idx = idx.reshape(-1, 3)
    mid = co[idx].mean(axis=1)
    lon = np.degrees(np.arctan2(mid[:, 1], mid[:, 0]))
    lat = np.degrees(np.arcsin(np.clip(mid[:, 2] / np.linalg.norm(mid, axis=1), -1, 1)))
    keep = np.zeros(len(mid), dtype=bool)
    for ringpts in polys:
        x, y = ringpts[:, 0], ringpts[:, 1]
        inside_box = (lon > x.min()) & (lon < x.max()) & (lat > y.min()) & (lat < y.max())
        cand = np.where(inside_box)[0]
        if not len(cand) or len(ringpts) < 8:
            continue
        px, py = lon[cand], lat[cand]
        hit = np.zeros(len(cand), dtype=bool)
        for i in range(len(x) - 1):
            x1, y1, x2, y2 = x[i], y[i], x[i + 1], y[i + 1]
            cross = (y1 > py) != (y2 > py)
            hit ^= cross & (px < (x2 - x1) * (py - y1) / ((y2 - y1) or 1e-12) + x1)
        keep[cand[hit]] = True
    # Chad sits at 18 degrees east: turn the globe so Africa faces the viewer (-Y)
    a = math.radians(-90 - 18 + turn)
    rot = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
    used, inv = np.unique(idx[keep], return_inverse=True)
    v = (co[used] @ rot.T) * radius
    mesh = bpy.data.meshes.new("land")
    mesh.from_pydata([tuple(p) for p in v], [], [tuple(int(k) for k in t) for t in inv.reshape(-1, 3)])
    mesh.validate()
    bpy.data.objects.remove(ball)
    ob = link(bpy.data.objects.new("land", mesh))
    ob.location = centre
    m = ob.modifiers.new("smooth", "SMOOTH")
    m.factor, m.iterations = 0.5, 6
    m = ob.modifiers.new("thick", "SOLIDIFY")
    m.thickness, m.offset = thickness, 1
    return smooth(ob, 60)


# ---------------------------------------------------------------- a theatre seat

def rounded(w, h, r, n=10):
    x, y = w / 2, h / 2
    return (arc(x - r, y - r, r, 0, 90, n) + arc(-x + r, y - r, r, 90, 180, n)
            + arc(-x + r, -y + r, r, 180, 270, n) + arc(x - r, -y + r, r, 270, 360, n))


def seat(cloth=PAPER["soleil"], frame=INK, folded=False, arms=True):
    """Faces -Y. About 1.2 wide and 1.75 tall; the floor is z = 0."""
    velvet = paper("velvet", cloth, rough=0.8, grain=0.02)
    dark = paper("frame", frame, rough=0.5, grain=0)
    # back
    back = slab(rounded(1.08, 1.18, 0.3), 0.26, "back", edge=0.11)
    back.rotation_euler = (math.radians(98), 0, 0)
    back.location = (0, 0.36, 1.16)
    dress(back, velvet)
    shell = slab(rounded(1.02, 1.1, 0.28), 0.08, "shell", edge=0.03)
    shell.rotation_euler = (math.radians(98), 0, 0)
    shell.location = (0, 0.52, 1.13)
    dress(shell, dark)
    # cushion, hinged at the back
    pan = slab(rounded(0.98, 0.98, 0.26), 0.3, "pan", edge=0.12)
    if folded:
        pan.rotation_euler = (math.radians(74), 0, 0)
        pan.location = (0, 0.12, 0.98)
    else:
        pan.rotation_euler = (math.radians(4), 0, 0)
        pan.location = (0, -0.26, 0.62)
    dress(pan, velvet)
    parts = [back, shell, pan]
    if arms:
        for s in (-1, 1):
            rest = box((0.16, 0.86, 0.12), (s * 0.66, -0.1, 0.98), "rest", 0.05)
            post = box((0.12, 0.56, 0.98), (s * 0.66, 0.12, 0.47), "post", 0.035)
            parts += [dress(rest, dark), dress(post, dark)]
    return group("seat", *parts)


# ---------------------------------------------------------------- one object per kind of event

def microphone(colour=PAPER["rose"]):
    body = paper("mic", colour)
    deep = paper("mic-deep", mix(colour, INK, 0.18))
    pale = paper("mic-pale", mix(colour, "#FFFFFF", 0.35))
    handle = dress(lathe([(0, -2.6), (0.3, -2.6), (0.36, -2.52), (0.4, -1.6), (0.56, 0.35), (0.6, 0.42), (0, 0.42)], "handle"), body)
    collar = dress(lathe([(0, 0.4), (0.74, 0.4), (0.8, 0.46), (0.8, 0.66), (0.74, 0.72), (0, 0.72)], "collar"), pale)
    core = dress(sphere(0.86, (0, 0, 1.38), "core"), deep)
    band = dress(ring(0.93, 0.075, (0, 0, 1.38)), pale)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=0.95, location=(0, 0, 1.38))
    mesh = bpy.context.object
    w = mesh.modifiers.new("wire", "WIREFRAME")
    w.thickness = 0.05
    w.use_even_offset = False
    mesh = dress(to_mesh(mesh), body)
    switch = dress(box((0.16, 0.12, 0.42), (0, -0.47, -0.62), "switch", 0.05), pale)
    return group("microphone", handle, collar, core, band, mesh, switch)


def football(colour=PAPER["pelouse"]):
    """A real 32-panel ball: twelve pentagons and twenty hexagons, sewn with a groove between them."""
    phi = (1 + 5 ** 0.5) / 2
    ico = np.array([(0, s1, s2 * phi) for s1 in (1, -1) for s2 in (1, -1)]
                   + [(s1, s2 * phi, 0) for s1 in (1, -1) for s2 in (1, -1)]
                   + [(s2 * phi, 0, s1) for s1 in (1, -1) for s2 in (1, -1)], dtype=float)
    ico /= np.linalg.norm(ico[0])
    edge = min(np.linalg.norm(ico[0] - ico[j]) for j in range(1, 12))
    near = [[j for j in range(12) if j != i and np.linalg.norm(ico[i] - ico[j]) < edge * 1.01] for i in range(12)]
    centres = [(ico[i], True) for i in range(12)]
    for i in range(12):
        for j in near[i]:
            for k in near[i]:
                if i < j < k and k in near[j]:
                    c = ico[i] + ico[j] + ico[k]
                    centres.append((c / np.linalg.norm(c), False))
    c = np.array([p for p, _ in centres])
    pent = np.array([p for _, p in centres])
    # a point belongs to the panel whose centre is nearest; pentagons are smaller, so they count for less
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=8, radius=1)
    ball = bpy.context.object
    me = ball.data
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    co /= np.linalg.norm(co, axis=1)[:, None]
    ang = np.arccos(np.clip(co @ c.T, -1, 1)) - np.where(pent, -0.028, 0.028)
    order = np.sort(ang, axis=1)
    gap = order[:, 1] - order[:, 0]
    groove = np.clip(gap / 0.06, 0, 1)
    height = 1 + 0.026 * (1 - (1 - groove) ** 2.2)
    co *= (height * 1.7)[:, None]
    me.vertices.foreach_set("co", co.ravel())
    owner = np.argmin(ang, axis=1)
    idx = np.empty(len(me.polygons) * 3, dtype=int)
    me.polygons.foreach_get("vertices", idx)
    first = owner[idx.reshape(-1, 3)[:, 0]]
    dress(ball, paper("ball", mix(colour, "#FFFFFF", 0.12), grain=0), paper("patch", mix(colour, INK, 0.62), grain=0))
    me.polygons.foreach_set("material_index", pent[first].astype(int))
    me.update()
    smooth(ball, 180)
    return group("football", ball)


def drum(colour=PAPER["soleil"]):
    """A goblet drum: carved foot, laced skin."""
    wood = paper("wood", mix(colour, PAPER["tomate"], 0.55))
    rope = paper("rope", mix(colour, INK, 0.62))
    skin = paper("skin", mix(colour, "#FFFFFF", 0.55))
    shell = dress(lathe([(0, -2.3), (0.86, -2.3), (0.94, -2.2), (0.9, -2.05), (0.52, -1.1), (0.48, -0.75), (0.62, -0.35), (1.12, 0.5),
                         (1.3, 1.25), (1.32, 1.72), (1.24, 1.78), (0, 1.78)], "shell"), wood)
    head = dress(lathe([(0, 1.86), (1.18, 1.85), (1.3, 1.78), (1.33, 1.68), (1.3, 1.6)], "head"), skin)
    parts = [shell, head, dress(ring(1.38, 0.07, (0, 0, 1.62)), rope), dress(ring(1.41, 0.06, (0, 0, 1.44)), rope),
             dress(ring(0.72, 0.06, (0, 0, -0.22)), rope), dress(ring(0.53, 0.07, (0, 0, -0.95)), rope)]
    n = 18
    for i in range(n):
        a = 2 * math.pi * i / n
        b = 2 * math.pi * (i + 0.5) / n
        c = 2 * math.pi * (i + 1) / n
        top = lambda q: (1.42 * math.cos(q), 1.42 * math.sin(q), 1.44)
        mid = lambda q: (1.2 * math.cos(q), 1.2 * math.sin(q), 0.6)
        low = (0.74 * math.cos(b), 0.74 * math.sin(b), -0.22)
        parts.append(dress(tube([top(a), mid((a + b) / 2 * 0.5 + a * 0.5), low], 0.032), rope))
        parts.append(dress(tube([low, mid((c + b) / 2 * 0.5 + c * 0.5), top(c)], 0.032), rope))
    return group("drum", *parts)


def badge(colour=PAPER["tomate"], font=None):
    """A conference badge on its ribbon."""
    card = slab(rounded(2.7, 3.7, 0.36), 0.18, "card", edge=0.05)
    slot = slab(rounded(0.8, 0.22, 0.1), 1.0, "slot", edge=0.001)
    slot.location = (0, 1.42, 0)
    card = dress(cut(card, [slot], soften=0.02), paper("card", colour))
    pale = paper("pale", mix(colour, "#FFFFFF", 0.82))
    deep = paper("deep", mix(colour, INK, 0.3))
    face = slab(rounded(2.2, 2.35, 0.2), 0.05, "face", edge=0.015)
    face.location = (0, -0.42, 0.1)
    dress(face, pale)
    head = dress(sphere(0.36, (0, 0.16, 0.12), "head"), deep)
    head.scale = (1, 1, 0.3)
    body = slab(arc(0, -0.78, 0.62, 0, 180, 30) + [(-0.62, -0.92), (0.62, -0.92)], 0.12, "body", edge=0.04)
    body.location = (0, 0, 0.15)
    dress(body, deep)
    line = slab(rounded(1.3, 0.16, 0.08), 0.04, "line", edge=0.01)
    line.location = (0, -1.26, 0.13)
    dress(line, paper("bar", mix(colour, "#FFFFFF", 0.45)))
    band = paper("ribbon", mix(colour, INK, 0.62))
    parts = [card, face, head, body, line]
    for s in (-1, 1):
        parts.append(dress(ribbon([(0.06 * s, 1.5, 0.05 * s), (0.2 * s, 2.3, 0.16 * s), (0.75 * s, 3.4, 0.1 * s), (1.35 * s, 4.7, -0.2)], 0.34), band))
    parts.append(dress(box((0.5, 0.3, 0.2), (0, 1.86, 0.04), "clip", 0.05), band))
    pivot = group("badge", *parts)
    return pivot


PASS = (6.0, 3.7)      # size of the member's pass


def member_pass(card=PAPER["soleil"], strap=PAPER["tomate"], up=13.0):
    """
    Your own pass: a blank card on a strap. It faces +Z and hangs from +Y. The app prints the name, so nothing is
    written on it here (components/PassCard.tsx).
    """
    w, h = PASS
    eye = h / 2 - 0.36                                  # where the hook goes through the card
    slot = slab(rounded(1.25, 0.26, 0.13), 1.0, "slot", edge=0.001)
    slot.location = (0, eye, 0)
    body = dress(cut(slab(rounded(w, h, 0.42), 0.17, "card", edge=0.05), [slot], soften=0.02), paper("card", card))
    steel, black = chrome(), gloss("clip", "#1B191F", rough=0.38, coat=0.25)
    loop = tube([(0, eye, 0), (0, eye - 0.02, 0.24), (0, eye + 0.3, 0.34), (0, eye + 0.72, 0.22), (0, eye + 0.78, 0),
                 (0, eye + 0.72, -0.22), (0, eye + 0.3, -0.34), (0, eye - 0.02, -0.24)], 0.08, "loop", cyclic=True)
    round_ = lambda r, d, y, name: cylinder(r, d, (0, eye + y, 0), (math.radians(90), 0, 0), name, 0.03)
    clip = eye + 1.3
    parts = [body, dress(loop, steel), dress(round_(0.21, 0.13, 0.86, "collar"), steel), dress(round_(0.13, 0.3, 1.0, "neck"), steel),
             dress(box((1.1, 0.5, 0.26), (0, clip, 0), "clip", 0.07), black)]
    for x in (-0.36, 0.36):
        parts.append(dress(cylinder(0.055, 0.05, (x, clip, 0.13), (0, 0, 0), "rivet", 0.015), steel))
    band = paper("strap", strap, rough=0.8, grain=0)
    nt = band.node_tree                                 # woven: fine ribs from edge to edge
    where, ribs, bump = (nt.nodes.new(n) for n in ("ShaderNodeTexCoord", "ShaderNodeTexWave", "ShaderNodeBump"))
    ribs.bands_direction = "Y"
    ribs.inputs["Scale"].default_value = 9
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.35, 0.02
    nt.links.new(where.outputs["Object"], ribs.inputs["Vector"])
    nt.links.new(ribs.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], nt.nodes["Principled BSDF"].inputs["Normal"])
    parts.append(dress(box((0.94, up, 0.05), (0, clip + up / 2, 0.04), "strap", 0.015), band))
    ink = printed()
    for i in range(int(up / 3.4)):
        word = dress(poster("SINOTICKET", 2.7, 0.36, 0.003), ink)
        word.rotation_euler = (0, 0, math.radians(90))
        word.location = (0, clip + 1.9 + i * 3.4, 0.068)
        parts.append(word)
    return group("pass", *parts)


def ribbon(points, width):
    """A flat band that follows points."""
    curve = bpy.data.curves.new("ribbon", "CURVE")
    curve.dimensions = "3D"
    curve.extrude = width / 2
    curve.bevel_depth = 0.02
    curve.bevel_resolution = 3
    curve.resolution_u = 24
    curve.twist_mode = "Z_UP"
    sp = curve.splines.new("NURBS")
    sp.points.add(len(points) - 1)
    for p, co in zip(sp.points, points):
        p.co = (*co, 1)
        p.tilt = math.radians(90)
    sp.use_endpoint_u = True
    sp.order_u = 4
    return to_mesh(link(bpy.data.objects.new("ribbon", curve)))


def hanger(colour=PAPER["lilas"], veil=True):
    """A coat hanger with a laffaye, the long veil women wear in Chad, thrown over it."""
    wood = paper("hanger", mix(colour, "#FFFFFF", 0.25))
    steel = gloss("hook", mix(colour, INK, 0.55), rough=0.3, metal=0.4)
    top = [(-2.35, -0.62), (-1.2, 0.18), (-0.35, 0.62), (0, 0.72), (0.35, 0.62), (1.2, 0.18), (2.35, -0.62)]
    arms = dress(tube([(x, 0, z) for x, z in top], 0.2), wood)
    bar = dress(tube([(-2.25, 0, -0.62), (-0.8, 0, -0.66), (0.8, 0, -0.66), (2.25, 0, -0.62)], 0.11), wood)
    hook = [(0, 0, 0.6), (0, 0, 1.25), (0.02, 0, 1.45), (0.42, 0, 1.62), (0.52, 0, 2.05), (0.2, 0, 2.42), (-0.28, 0, 2.38), (-0.48, 0, 2.02)]
    parts = [arms, bar, dress(tube(hook, 0.075), steel)]
    if veil:
        parts.append(laffaye(colour, arms))
    return group("hanger", *parts)


def laffaye(colour, hanger_mesh, frames=70):
    """Really thrown: a sheet of cloth falls on the hanger and Blender works out the folds."""
    scene = bpy.context.scene
    col = hanger_mesh.modifiers.new("Collision", "COLLISION")
    hanger_mesh.collision.thickness_outer = 0.03
    hanger_mesh.collision.cloth_friction = 40
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=84, y_subdivisions=110, size=1, location=(0.1, 0.25, 1.02))
    sheet = bpy.context.object
    sheet.scale = (4.9, 7.6, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    # leave room for the hook
    me = sheet.data
    keep = [p.index for p in me.polygons if not (abs(p.center.x + 0.1) < 0.16 and abs(p.center.y + 0.25) < 0.16)]
    verts = [tuple(v.co) for v in me.vertices]
    faces = [tuple(me.polygons[i].vertices) for i in keep]
    clean = bpy.data.meshes.new("veil")
    clean.from_pydata(verts, [], faces)
    old = sheet.data
    sheet.data = clean
    bpy.data.meshes.remove(old)
    cloth = sheet.modifiers.new("Cloth", "CLOTH")
    st = cloth.settings
    st.quality = 6
    st.mass = 0.18
    st.tension_stiffness = st.compression_stiffness = 12
    st.shear_stiffness = 4
    st.bending_stiffness = 0.12
    st.air_damping = 2.2
    cloth.collision_settings.distance_min = 0.02
    cloth.collision_settings.use_self_collision = True
    cloth.collision_settings.self_distance_min = 0.02
    cloth.collision_settings.collision_quality = 3
    cloth.point_cache.frame_end = frames
    scene.frame_end = frames
    for f in range(1, frames + 1):
        scene.frame_set(f)
    veil = to_mesh(sheet)
    hanger_mesh.modifiers.remove(col)
    m = veil.modifiers.new("soft", "SUBSURF")
    m.levels = m.render_levels = 1
    m = veil.modifiers.new("thick", "SOLIDIFY")
    m.thickness = 0.025
    # a printed border, as on a real one: colour follows the cloth, not the folds
    mat = paper("veil", colour, rough=0.75, grain=0)
    band = paper("band", PAPER["soleil"], rough=0.75, grain=0)
    dress(veil, mat, band)
    # rows of the original grid: vertices are numbered left to right, then front to back
    row = 85
    for p in veil.data.polygons:
        v = min(p.vertices)
        r, cidx = v // row, v % row
        edge = min(r, 110 - r)
        if edge in (4, 5, 6, 9) or min(cidx, 84 - cidx) in (3, 4):
            p.material_index = 1
    return smooth(veil, 180)


# ---------------------------------------------------------------- the box office

def ticket_roll(colour=PAPER["soleil"], side=PAPER["tomate"]):
    """A roll of tickets with a few hanging off it."""
    import ticket as T
    sheet = paper("roll", colour)
    edge = paper("edge", mix(colour, "#FFFFFF", 0.4))
    profile = [(0.42, -0.9), (1.55, -0.9), (1.6, -0.86), (1.6, 0.86), (1.55, 0.9), (0.42, 0.9), (0.42, -0.9)]
    roll = dress(lathe(profile, "roll"), sheet)
    roll.rotation_euler = (0, math.radians(90), 0)
    parts = [roll]
    for i, r in enumerate(np.linspace(0.52, 1.5, 12)):
        for s in (-1, 1):
            parts.append(dress(ring(r, 0.012, (s * 0.905, 0, 0), (0, math.radians(90), 0)), paper("line", mix(colour, INK, 0.25), grain=0)))
    core = dress(lathe([(0.34, -0.94), (0.42, -0.94), (0.42, 0.94), (0.34, 0.94), (0.34, -0.94)], "core"), paper("core", side))
    core.rotation_euler = (0, math.radians(90), 0)
    parts.append(core)
    # three tickets hang off the roll, with a bite at each end and a tear line between them
    h = 1.32
    for i in range(3):
        top = -0.05 - i * h
        bite = 0.17
        pts = arc(-0.88, top, bite, 0, -90, 12) + arc(-0.88, top - h, bite, 90, 0, 12)
        pts += arc(0.88, top - h, bite, 180, 90, 12) + arc(0.88, top, bite, 270, 180, 12)
        piece = slab(pts, 0.07, "piece", edge=0.015)
        piece.rotation_euler = (math.radians(90), 0, 0)
        piece.location = (0, -1.575, 0)
        parts.append(dress(piece, sheet if i % 2 == 0 else paper("piece2", side)))
    return group("roll", *parts)


def megaphone(colour=PAPER["azur"]):
    body = paper("horn", colour)
    pale = paper("pale", mix(colour, "#FFFFFF", 0.6))
    dark = paper("dark", mix(colour, INK, 0.45))
    horn = lathe([(0.36, -1.5), (0.44, -1.45), (0.52, -0.4), (0.8, 0.5), (1.35, 1.3), (1.62, 1.55), (1.66, 1.62), (1.58, 1.64),
                  (1.28, 1.38), (0.72, 0.56), (0.42, -0.4), (0.34, -1.4)], "horn")
    dress(horn, body)
    rim = dress(ring(1.62, 0.085, (0, 0, 1.6)), pale)
    back = dress(lathe([(0, -2.02), (0.4, -2.02), (0.52, -1.9), (0.54, -1.5), (0, -1.5)], "back"), pale)
    cone_in = dress(sphere(0.3, (0, 0, 0.2), "cone"), dark)
    grip = dress(box((0.34, 0.5, 1.5), (0, 0, 0), "grip", 0.12), dark)
    grip.location = (0, -0.95, -1.05)
    grip.rotation_euler = (math.radians(74), 0, 0)
    pivot = group("megaphone", horn, rim, back, cone_in, grip)
    return pivot


# ---------------------------------------------------------------- the hall, seen from the back row

def seat_from_behind(cloth="#6E6984", guest=None, scarf=None):
    """One seat of the seat map. We look at the stage, so we see the back of the seat (it faces +Y)."""
    velvet = paper("velvet", cloth, rough=0.75, grain=0.02)
    dark = paper("frame", mix(cloth, "#0A090D", 0.45), rough=0.6, grain=0)
    back = slab(rounded(1.2, 1.16, 0.32), 0.32, "back", edge=0.13)
    back.rotation_euler = (math.radians(80), 0, 0)
    back.location = (0, -0.3, 1.0)
    pan = slab(rounded(1.06, 0.9, 0.26), 0.3, "pan", edge=0.12)
    pan.location = (0, 0.3, 0.55)
    foot = box((0.5, 0.5, 0.5), (0, 0.05, 0.2), "foot", 0.08)
    parts = [dress(back, velvet), dress(pan, velvet), dress(foot, dark)]
    for s in (-1, 1):
        parts.append(dress(box((0.2, 0.86, 0.2), (s * 0.7, 0.1, 0.86), "rest", 0.08), dark))
    if guest:
        skin = paper("guest", guest, rough=0.8, grain=0)
        head = dress(sphere(0.29, (0, 0.12, 1.98), "head"), skin)
        head.scale = (1, 1.05, 1.08)
        body = dress(lathe([(0, 0.6), (0.4, 0.62), (0.48, 0.9), (0.49, 1.3), (0.4, 1.52), (0.16, 1.62), (0.13, 1.78), (0, 1.78)], "body"), skin)
        body.location = (0, 0.14, 0)
        body.scale = (1.02, 0.72, 1)
        parts += [head, body]
    if scarf:
        cloth_m = paper("scarf", scarf, rough=0.8, grain=0.02)
        fold = slab(rounded(0.5, 0.8, 0.1), 0.09, "fold", edge=0.035)
        fold.rotation_euler = (math.radians(80), 0, 0)
        fold.location = (0.18, -0.53, 1.14)
        over = dress(tube([(-0.07, -0.26, 1.62), (0.18, -0.26, 1.63), (0.43, -0.26, 1.62)], 0.17), cloth_m)
        parts += [dress(fold, cloth_m), over]
    return group("seat", *parts)


SCREEN = (8.6, 3.1)        # width and height of the screen on the stage


def stage(colour=PAPER["rose"]):
    """The lit stage at the top of the seat map: a flat screen (the app prints the title on it) on a platform."""
    deck = slab([(-5.6, 0.7), *arc(0, 10.2, 12.0, 242.2, 297.8, 60), (5.6, 0.7)], 0.5, "deck", edge=0.06)
    deck.location = (0, 0, 0.0)
    dress(deck, paper("deck", "#3B3745", rough=0.45, grain=0))
    lip = [(x, y - 0.03, 0.2) for x, y in arc(0, 10.2, 12.02, 243.4, 296.6, 60)]
    strip = dress(tube(lip, 0.05, resolution=2), glow("strip", mix(colour, "#FFFFFF", 0.25), 2.6))
    w, h = SCREEN
    screen = slab(rounded(w, h, 0.16), 0.24, "screen", edge=0.05)
    screen.rotation_euler = (math.radians(90), 0, 0)
    screen.location = (0, 0.35, 0.36 + h / 2)
    m = paper("screen", colour, rough=0.6, grain=0)
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Emission Color"].default_value = b.inputs["Base Color"].default_value
    b.inputs["Emission Strength"].default_value = 0.42
    dress(screen, m)
    black = paper("speaker", "#2B2833", rough=0.6, grain=0)
    cone_m = paper("cone", "#4A4656", rough=0.5, grain=0)
    parts = [deck, strip, screen]
    for s in (-1, 1):
        for k in range(3):
            z = 0.62 + k * 1.02
            parts.append(dress(box((0.86, 0.7, 0.96), (s * 4.98, 0.05, z), "speaker", 0.06), black))
            c = lathe([(0, -0.02), (0.1, -0.02), (0.3, 0.07), (0.35, 0.07), (0.35, 0.0)], "cone")
            c.rotation_euler = (math.radians(90), 0, 0)
            c.location = (s * 4.98, -0.32, z)
            parts.append(dress(c, cone_m))
    return group("stage", *parts)


def seat_row(papers=("azur", None, "soleil", None, "azur"), gap=1.5):
    """A row of theatre seats; the one in the middle is yours and a ticket lies on it."""
    import ticket as T
    parts = []
    for i, p in enumerate(papers):
        s = seat(PAPER[p] if p else WHITE, folded=i != len(papers) // 2)
        s.location = ((i - (len(papers) - 1) / 2) * gap, 0, 0)
        parts.append(s)
    t = T.ticket(PAPER["tomate"], WHITE, "mine")
    t.scale = (0.125,) * 3
    t.rotation_euler = (math.radians(3), 0, math.radians(24))
    t.location = (0, -0.32, 0.83)
    parts.append(t)
    return group("row", *parts)


def printer():
    """The mouth of the ticket machine: the app slides the new ticket out from under it."""
    body = dress(box((9.4, 1.6, 1.9), (0, 0, 0), "body", 0.34, 8), paper("body", "#2B2833", rough=0.45, grain=0))
    lip = dress(box((8.3, 0.5, 0.34), (0, -0.78, -0.62), "lip", 0.14, 6), paper("lip", "#17151C", rough=0.35, grain=0))
    lamp = dress(sphere(0.11, (3.95, -0.78, 0.42), "lamp"), glow("lamp", PAPER["pelouse"], 3.0))
    words = dress(poster("SINOTICKET", 3.1, 0.42, 0.01), paper("words", "#6C6780", grain=0))
    words.rotation_euler = (math.radians(90), 0, 0)
    words.location = (-2.35, -0.81, 0.36)
    return group("printer", body, lip, lamp, words)

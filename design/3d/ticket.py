"""
The SinoTicket ticket: our mark, as a real object.

Same drawing as the old logo (a ticket with a bite out of each side and three punched holes, a second
ticket behind it), but in thick card and in the colours of Chad: blue, yellow, red.
Rendered by render.py.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh  # noqa: E402
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402

from lib import (  # noqa: E402
    HERE, PAPER, arc, cut, dress, empty, ink_picture, link, paper, parent, poster, printed, slab, smooth,
)

W, H = 6.0, 3.3        # size of the ticket
R = 0.34               # corner radius
BITE = 0.62            # radius of the bites on the short sides
SPLIT = 1.42           # where the stub starts
THICK = 0.2


def corner(cx, cy, a0):
    return arc(cx, cy, R, a0, a0 + 90, 14)


def left_part():
    """From the left edge to the perforation, counter-clockwise."""
    pts = []
    pts += [(SPLIT, -H / 2), (SPLIT, H / 2)]
    pts += corner(-W / 2 + R, H / 2 - R, 90)
    pts += arc(-W / 2, 0, BITE, 90, -90, 40)
    pts += corner(-W / 2 + R, -H / 2 + R, 180)
    return pts


def right_part():
    pts = []
    pts += [(SPLIT, H / 2), (SPLIT, -H / 2)]
    pts += corner(W / 2 - R, -H / 2 + R, 270)
    pts += arc(W / 2, 0, BITE, 270, 90, 40)
    pts += corner(W / 2 - R, H / 2 - R, 0)
    return pts


def punched(ob, y_list, radius):
    """Punch round holes on the perforation, and a dash between them where the stub tears."""
    cutters = []
    for y in y_list:
        bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=2, location=(SPLIT, y, 0), vertices=64)
        cutters.append(bpy.context.object)
    return cut(ob, cutters, soften=0.03)


def teeth(top, bottom, n=17, depth=0.055):
    """The little bites left along the tear line."""
    step = (top - bottom) / n
    pts = []
    for i in range(n):
        y = top - step * i
        pts += [(SPLIT, y), (SPLIT + depth, y - step * 0.28), (SPLIT + depth, y - step * 0.72)]
    return pts + [(SPLIT, bottom)]


def ticket(main, stub, name="ticket", words=(), torn=False, tall=2.3):
    """
    The front faces +Z. The pivot has two children, `-main` and `-stub`, so the stub can be torn off.
    `tall` is the height of all the words together.
    """
    pivot, body, tail = empty(name), empty(name + "-main"), empty(name + "-stub")
    parent(body, pivot)
    parent(tail, pivot)
    holes = [0.92, 0, -0.92]
    left, right = left_part(), right_part()
    if torn:
        left = teeth(H / 2, -H / 2)[::-1] + left[2:]
        right = [(x - 0.0, y) for x, y in teeth(H / 2, -H / 2)] + right[2:]
    a = punched(slab(left, THICK, name + "-a", edge=0.035), holes, 0.3)
    b = punched(slab(right, THICK, name + "-b", edge=0.035), holes, 0.3)
    parent(dress(a, paper(name + "-paper", main)), body)
    parent(dress(b, paper(name + "-paper2", stub)), tail)
    ink = printed(name + "-ink")
    x0, x1 = -W / 2 + 0.98, SPLIT - 0.58
    if words:
        gap = 0.2
        each = (tall - gap * (len(words) - 1)) / len(words)
        for i, line in enumerate(words):
            t = poster(line, x1 - x0, each, 0.006)
            t.location = ((x0 + x1) / 2, tall / 2 - each / 2 - i * (each + gap), THICK / 2 + 0.004)
            parent(dress(t, ink), body)
    return pivot


def pair(front=("soleil", "tomate"), back=("tomate", "soleil"), words=(), torn=False, tall=2.3):
    root = empty("root")
    f = ticket(PAPER[front[0]], PAPER[front[1]], "front", words, torn, tall)
    b = ticket(PAPER[back[0]], PAPER[back[1]], "back")
    b.location = (-0.5, 0.42, -0.62)
    b.rotation_euler = (0, 0, math.radians(17))
    parent(f, root)
    parent(b, root)
    return root


def pose(root, yaw, pitch=0, roll=14):
    """yaw: turn left or right, pitch: lean back, roll: the slant of the mark."""
    root.rotation_mode = "XYZ"
    root.rotation_euler = (math.radians(90 + pitch), math.radians(-roll), math.radians(yaw))


# ---------------------------------------------------------------- upright tickets, as they stick out of a pocket

UP_W, UP_H, UP_THICK = 3.3, 5.7, 0.13
PHOTO = 3.9            # height of the photograph
DOTS = 30              # size of the printer's dots its upper edge dissolves into, in pixels of the photograph


def upright():
    """Outline of the ticket of an event, as in theme/ticketPath.ts: a bite at the top and one at the bottom."""
    r, b, x, y = 0.26, 0.2, UP_W / 2, UP_H / 2
    return (arc(x - r, y - r, r, 0, 90, 12) + arc(0, y, b, 360, 180, 26) + arc(-x + r, y - r, r, 90, 180, 12)
            + arc(-x + r, -y + r, r, 180, 270, 12) + arc(0, -y, b, 180, 0, 26) + arc(x - r, -y + r, r, 270, 360, 12))


def ink_of(photo, skip):
    """
    How much ink a photograph of assets/prints puts on the paper, from 0 to 1, the first row at the top.
    Same recipe as the shader in components/ui/Print.tsx. `skip` is the part left out at the top.
    """
    image = bpy.data.images.load(os.path.join(HERE, "..", "..", "assets", "prints", photo + ".webp"))
    w, h = image.size
    grey = np.array(image.pixels[:]).reshape(h, w, 4)[::-1, :, :3].mean(2)
    out_w, out_h = 1320, round(1320 * PHOTO / UP_W)
    scale = max(out_w / w, out_h / (h * (1 - skip)))
    y = np.clip((np.arange(out_h) + 0.5) / scale + min(skip * h, h - out_h / scale) - 0.5, 0, h - 1.001)
    x = np.clip((np.arange(out_w) + 0.5) / scale + (w - out_w / scale) / 2 - 0.5, 0, w - 1.001)
    y0, x0 = y.astype(int), x.astype(int)
    fy, fx = (y - y0)[:, None], (x - x0)[None, :]
    at = lambda j, i: grey[np.ix_(y0 + j, x0 + i)]
    grey = (at(0, 0) * (1 - fx) + at(0, 1) * fx) * (1 - fy) + (at(1, 0) * (1 - fx) + at(1, 1) * fx) * fy

    dark, light = np.quantile(grey, 0.03) * 0.9, np.quantile(grey, 0.95) * 0.97
    ink = 1 - np.clip((grey - dark) / max(0.3, light - dark), 0, 1)
    ease = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
    row, column = np.mgrid[0:out_h, 0:out_w].astype(float)
    t = np.clip(row / (out_h * 0.295), 0, 1)
    left = ink * ease(0, 1, t)
    turn = 2 * math.pi / math.sqrt(8) / DOTS
    screen = 0.5 + 0.25 * (np.cos((column + row) * turn) + np.cos((column - row) * turn))
    dotted = ease(-0.08, 0.08, left - screen) * ease(0.03, 0.16, left)
    k = ease(0.55, 1, t)
    return dotted * (1 - k) + ink * k


def curl(ob, bend):
    """Bends what lies on the ticket backwards, around a cylinder along x."""
    to, back = ob.matrix_world.copy(), ob.matrix_world.inverted()
    for v in ob.data.vertices:
        at = to @ v.co
        r, a = 1 / bend, at.y * bend
        v.co = back @ Vector((at.x, (r + at.z) * math.sin(a), (r + at.z) * math.cos(a) - r))
    ob.data.update()


def sheet(w, h, y, n=40):
    """A flat net with a picture on it, fine enough to bend."""
    net = [(i / n, j / n) for j in range(n + 1) for i in range(n + 1)]
    faces = [(k, k + 1, k + n + 2, k + n + 1) for j in range(n) for k in range(j * (n + 1), j * (n + 1) + n)]
    mesh = bpy.data.meshes.new("photo")
    mesh.from_pydata([(w * (u - 0.5), y + h * (v - 0.5), 0) for u, v in net], [], faces)
    layer = mesh.uv_layers.new(name="uv")
    for corner_ in mesh.loops:
        layer.data[corner_.index].uv = net[corner_.vertex_index]
    return link(bpy.data.objects.new("photo", mesh))


def event(colour, word, photo, skip, bend=0.045):
    """The ticket of an event, standing up: one word, one photograph, a little curved like card from a pocket."""
    pivot = empty("event")
    card = slab(upright(), UP_THICK, "card", edge=0.03)
    strips = bmesh.new()
    strips.from_mesh(card.data)
    for i in range(1, 30):                              # a flat card has no edges to bend along
        bmesh.ops.bisect_plane(strips, geom=strips.verts[:] + strips.edges[:] + strips.faces[:],
                               plane_co=(0, -UP_H / 2 + UP_H * i / 30, 0), plane_no=(0, 1, 0))
    strips.to_mesh(card.data)
    strips.free()
    dress(smooth(card), paper("card", colour))
    title = dress(poster(word, UP_W - 0.56, 0.74, 0.004), printed())
    title.location = (0, UP_H / 2 - 0.42 - 0.37, UP_THICK / 2 + 0.004)
    print_ = dress(sheet(UP_W, PHOTO, UP_H / 2 - 1.05 - PHOTO / 2), ink_picture(ink_of(photo, skip)))
    print_.location.z = UP_THICK / 2 + 0.003
    bpy.context.view_layer.update()
    for ob in (card, title, print_):
        curl(ob, bend)
        parent(ob, pivot)
    return pivot

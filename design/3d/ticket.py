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
import bpy  # noqa: E402
from lib import (  # noqa: E402
    PAPER, arc, cut, dress, empty, paper, parent, poster, printed, slab,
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

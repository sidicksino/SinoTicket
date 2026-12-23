"""
Renders every 3D picture of the app.

    Blender -b -P design/3d/render.py -- OUT job [job ...]       job names are the keys of JOBS, or "all"
    Blender -b -P design/3d/render.py -- OUT draft:job           small and fast, to look at a change

Then `python design/3d/pack.py OUT` turns the PNG files into the small WebP files in assets/3d.
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
from mathutils import Vector  # noqa: E402

import objects as O  # noqa: E402
import ticket as T  # noqa: E402
from lib import (  # noqa: E402
    PAPER, WHITE, aim, area, bounds, camera, empty, frame, ground, out_dir, parent, render, reset, studio, world_light,
)

OUT = out_dir()
DRAFT = False


def start(w, h=None, samples=96):
    h = h or w
    k = 0.45 if DRAFT else 1
    return reset(int(w * k), int(h * k), samples=32 if DRAFT else samples)


def save(name):
    render(os.path.join(OUT, name + ".png"))


def steps(n):
    n = 3 if DRAFT else n
    return [(i, i / (n - 1)) for i in range(n)]


def hero():
    """The brand ticket, turning: the app shows the frame that matches how you hold the phone."""
    size = 760                                          # wide enough for the ticket behind, when it turns away
    start(size)
    root = T.pair(words=("SINO", "TICKET"))
    studio()
    camera((0, -19, 0), (0.0, 0, 0), lens=88 * 640 / size)
    for i, t in steps(36):
        T.pose(root, yaw=(t * 2 - 1) * 36, pitch=-8 + 5 * math.sin(math.pi * t))
        save(f"hero-{i:02d}")


def arch():
    start(812, 884)
    ob = O.arch()
    studio(scale=1.25)
    ground(bounds(ob)[0].z)
    turn = empty("turn")
    parent(ob, turn)
    frame(ob, 0, 9, lens=70, margin=1.0)               # room for the corners of the base when it turns
    for i, t in steps(28):
        turn.rotation_euler = (0, 0, math.radians((t * 2 - 1) * 30))
        save(f"arch-{i:02d}")


def row():
    start(1000, 760)
    ob = O.seat_row()
    studio(scale=1.0)
    ground(0)
    turn = empty("turn")
    parent(ob, turn)
    camera((0, -13.5, 4.4), (0, 0, 0.8), lens=88)
    for i, t in steps(24):
        turn.rotation_euler = (0, 0, math.radians((t * 2 - 1) * 24))
        save(f"row-{i:02d}")


def tear():
    """The stub comes off as the finger moves."""
    start(700, 640)
    root = empty("root")
    f = T.ticket(PAPER["azur"], PAPER["tomate"], "front", ("SINO", "TICKET"), torn=True)
    parent(f, root)
    studio()
    camera((0.25, -19, 0), (0.25, 0, 0), lens=84)
    T.pose(root, yaw=-14, pitch=-10, roll=10)
    stub = [c for c in f.children if c.name.startswith("front-stub")][0]
    for i, t in steps(24):
        e = t ** 1.6
        stub.location = (0.86 * e, -0.5 * e, 0.55 * e)
        stub.rotation_euler = (math.radians(10 * e), math.radians(-26 * e), math.radians(-17 * e))
        save(f"tear-{i:02d}")


CATEGORY = {
    "music": lambda: tilt(O.microphone(PAPER["rose"]), 8, 32),
    "sports": lambda: O.football(PAPER["pelouse"]),
    "cultural": lambda: O.drum(PAPER["soleil"]),
    "business": lambda: tilt(O.badge(PAPER["tomate"]), 84, -7),
    "fashion": lambda: O.hanger(PAPER["lilas"]),
}
# turn, height, margin, and how far the camera is raised: the strap of the badge goes on beyond the picture
VIEW = {"music": (-20, 6, 0.93), "sports": (-20, 16, 0.98), "cultural": (-24, 16, 0.92), "business": (-24, 7, 0.78, -0.42), "fashion": (-20, 4, 0.9)}


def tilt(ob, x, y=0, z=0):
    ob.rotation_euler = (math.radians(x), math.radians(y), math.radians(z))
    return ob


def category(name):
    def job():
        start(900)
        ob = CATEGORY[name]()
        lo, hi = bounds(ob)
        studio(scale=max(0.4, max(hi - lo) / 6))           # no floor: these stand on buttons and empty pages
        turn, height, margin, *lift = VIEW[name]
        frame(ob, turn, height, margin=margin, lift=sum(lift))
        save(f"cat-{name}")
    return job


def roll():
    start(760, 940)
    ob = O.ticket_roll()
    studio(scale=0.9)
    frame(ob, -34, 10, margin=0.98)
    save("roll")


def megaphone():
    start(760)
    ob = tilt(O.megaphone(PAPER["azur"]), 78, 0, 38)
    studio(scale=0.8)
    frame(ob, -30, 12, margin=0.92)
    save("megaphone")


SEATS = {
    "free": {}, "taken": {"cloth": "#2C2934", "guest": "#858095"}, "held": {"scarf": PAPER["soleil"]},
    **{f"mine-{k}": {"cloth": v} for k, v in PAPER.items()},
}


def seats():
    """The pieces of the seat map. Every one is photographed from exactly the same place."""
    for name, look in SEATS.items():
        start(216, 252, samples=128)
        O.seat_from_behind(**look)
        world_light(0.4)
        area("stage", (0, 6, 6), (0, 0, 1), size=5, power=700)
        area("house", (-3, -4.5, 7.5), (0, 0, 1), size=5, power=430)
        area("side", (5, -3, 3), (0, 0, 1), size=4, power=110)
        e = math.radians(34)
        camera((0, -20 * math.cos(e), 20 * math.sin(e) + 1.2), (0, 0, 1.2), ortho=2.32)
        save(f"seat-{name}")


def stage():
    """One stage for each paper, and where its screen lies in the picture, so the app can print on it."""
    for name, colour in PAPER.items():
        s = start(1200, 560)
        ob = O.stage(colour)
        world_light(0.5)
        area("front", (0, -9, 9), (0, 0, 1), size=8, power=640)
        area("above", (0, 2, 9), (0, 0, 0), size=6, power=420, colour=colour)
        e = math.radians(20)
        cam = camera((0, -26 * math.cos(e), 26 * math.sin(e) + 1.45), (0, -0.4, 1.45), ortho=11.9)
        bpy.context.view_layer.update()
        w, h = O.SCREEN
        a = world_to_camera_view(s, cam, Vector((-w / 2, 0.23, 0.36 + h)))
        b = world_to_camera_view(s, cam, Vector((w / 2, 0.23, 0.36)))
        with open(os.path.join(OUT, "stage.json"), "w") as f:
            json.dump({"left": a.x, "top": 1 - a.y, "right": b.x, "bottom": 1 - b.y}, f)
        save(f"stage-{name}")


def printer():
    start(1200, 300)
    O.printer()
    world_light(0.5)
    area("top", (-2, -5, 7), (0, 0, 0), size=6, power=900)
    area("front", (3, -9, 1), (0, 0, 0), size=6, power=260)
    camera((0, -20, 1.2), (0, 0, 0), ortho=9.9)
    save("printer")


def icon():
    """App icon and splash picture: the ticket of the welcome page. The icon is seen small, so its letters are taller."""
    for name, tall in (("icon", 2.72), ("splash", 2.3)):
        start(1024, samples=192)
        root = T.pair(words=("SINO", "TICKET"), tall=tall)
        studio()
        camera((0.02, -19, 0.05), (0.02, 0, 0.05), lens=88 * 0.98)
        T.pose(root, yaw=0, pitch=-3)
        save(name)


EVENTS = {                                              # paper, photograph, part of it left out at the top, turn
    "concert": ("rose", "guitar", 0.13, -10), "match": ("pelouse", "kick", 0.30, 0), "festival": ("soleil", "dancer", 0.10, 10),
}


def tickets():
    """The tickets in the pocket of the sign-in page. Their words are the same in French and in English."""
    for name, (colour, photo, skip, turn) in EVENTS.items():
        start(860, 1430, samples=160)
        ob = T.event(PAPER[colour], name.upper(), photo, skip)
        ob.rotation_euler = (math.radians(83), 0, math.radians(turn))
        studio()
        camera((0, -30, 0), (0, 0, 0), lens=150)
        save(f"ticket-{name}")


def member_pass():
    """Seen from straight in front, so that the app can print on it. pass.json says where the card lies in the picture."""
    s = start(1320, 2000, samples=160)
    ob = O.member_pass()
    ob.rotation_euler = (math.radians(90), 0, 0)
    studio()
    area("low", (1.5, -7, -6), size=6, power=210)       # keeps the paper yellow down to the lower edge
    w, h = O.PASS
    wide = w * 1.1
    tall = wide * 2000 / 1320
    middle = -h / 2 - w * 0.06 + tall / 2
    cam = camera((0, -30, middle), (0, 0, middle), ortho=max(wide, tall))
    bpy.context.view_layer.update()
    a = world_to_camera_view(s, cam, Vector((-w / 2, 0, h / 2)))
    b = world_to_camera_view(s, cam, Vector((w / 2, 0, -h / 2)))
    with open(os.path.join(OUT, "pass.json"), "w") as f:
        json.dump({"left": a.x, "top": 1 - a.y, "right": b.x, "bottom": 1 - b.y}, f)
    save("pass")


JOBS = {"tickets": tickets, "pass": member_pass, "hero": hero, "printer": printer, "icon": icon, "arch": arch, "row": row, "tear": tear, "roll": roll, "megaphone": megaphone, "seats": seats, "stage": stage,
        **{f"cat-{k}": category(k) for k in CATEGORY}}

if __name__ == "__main__":
    names = sys.argv[sys.argv.index("--") + 2:]
    for job in list(JOBS) if names == ["all"] else names:
        DRAFT = job.startswith("draft:")
        JOBS[job.replace("draft:", "")]()

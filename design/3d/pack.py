"""
Turns the PNG files of render.py into what the app ships.

    python design/3d/pack.py OUT          needs Pillow and numpy

  assets/3d/*.webp      pictures and turning frames, cropped to the same box for every frame of a turn
  assets/3d/index.ts    the require() list, so a new render needs no hand editing
  assets/icons/*.png    app icon (light, dark, tinted), Android layers and the splash picture
"""
import glob
import json
import os
import re
import sys

import numpy as np
from PIL import Image, ImageFilter

OUT = sys.argv[1]
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
TO = os.path.join(ROOT, "assets", "3d")
ICONS = os.path.join(ROOT, "assets", "icons")
AZUR = "#4B8BFF"
SPLASH_ART = 0.94                  # width of the ticket in the splash picture
os.makedirs(TO, exist_ok=True)

TURNS = ["hero", "arch", "row", "tear"]
MELT = {"row": {"bottom": 0.22}, "arch": {"bottom": 0.16, "sides": 0.15}}


def load(name):
    return Image.open(os.path.join(OUT, name + ".png")).convert("RGBA")


def alpha_box(images, floor=6):
    """The smallest box that holds every picture, with 2 px to spare."""
    x0, y0, x1, y1 = 10 ** 6, 10 ** 6, 0, 0
    for im in images:
        a = np.asarray(im.getchannel("A")) > floor
        ys, xs = np.where(a.any(1))[0], np.where(a.any(0))[0]
        x0, y0, x1, y1 = min(x0, xs[0]), min(y0, ys[0]), max(x1, xs[-1]), max(y1, ys[-1])
    w, h = images[0].size
    return max(0, x0 - 2), max(0, y0 - 2), min(w, x1 + 3), min(h, y1 + 3)


def melt(im, bottom=0.0, sides=0.0):
    """Floor shadows end where the camera does. Let them run out towards the edges instead of being cut."""
    a = np.asarray(im).astype(float)
    h, w = a.shape[:2]
    ease = lambda d: np.clip(d, 0, 1) ** 2 * (3 - 2 * np.clip(d, 0, 1))
    k = np.ones((h, w))
    if bottom:
        k *= ease((h - 1 - np.arange(h)) / (h * bottom))[:, None]
    if sides:
        x = np.arange(w)
        k *= ease(np.minimum(x, w - 1 - x) / (w * sides))[None, :]
        k = np.where(a[..., 3] > 215, 1, k)             # the object itself stays solid
    a[..., 3] *= k
    return Image.fromarray(a.round().astype("uint8"))


def save(im, name, quality=84):
    im.save(os.path.join(TO, name + ".webp"), "WEBP", quality=quality, alpha_quality=88, method=6)


def pictures():
    sizes, frames = {}, {}
    for t in TURNS:
        names = sorted(os.path.basename(p)[:-4] for p in glob.glob(os.path.join(OUT, f"{t}-[0-9][0-9].png")))
        if not names:
            continue
        ims = [load(n) for n in names]
        box = alpha_box(ims)
        frames[t] = names
        sizes[t] = [box[2] - box[0], box[3] - box[1]]
        for n, im in zip(names, ims):
            im = im.crop(box)
            save(melt(im, **MELT[t]) if t in MELT else im, n, 80)
    seats = sorted(os.path.basename(p)[:-4] for p in glob.glob(os.path.join(OUT, "seat-*.png")))
    box = alpha_box([load(n) for n in seats])
    for n in seats:                                     # one box for all, so they swap without moving
        im = load(n).crop(box)
        sizes[n] = list(im.size)
        save(im, n, 88)
    for n in ["cat-music", "cat-sports", "cat-cultural", "cat-business", "cat-fashion", "roll", "megaphone", "printer",
              *[f"stage-{p}" for p in ("azur", "rose", "pelouse", "soleil", "tomate", "lilas")]]:
        im = load(n)
        im = im.crop(alpha_box([im])) if not n.startswith("stage-") else im
        sizes[n] = list(im.size)
        save(im, n)
    screen = json.load(open(os.path.join(OUT, "stage.json")))
    # The splash picture is the middle frame of the turning ticket. Say how to lay one exactly on the other.
    middle = load(frames["hero"][(len(frames["hero"]) - 1) // 2]).crop(alpha_box([load(n) for n in frames["hero"]]))
    x0, y0, x1, y1 = alpha_box([middle])
    fit = {"scale": SPLASH_ART * middle.width / (x1 - x0), "x": (x0 + x1) / 2 / middle.width - 0.5, "y": (y0 + y1) / 2 / middle.height - 0.5}
    key = lambda n: f'"{n}"' if re.search(r"\W", n) else n
    with open(os.path.join(TO, "index.ts"), "w") as f:
        f.write("// Written by design/3d/pack.py. Do not edit by hand.\n\n")
        f.write("export const pictures = {\n")
        for n in sizes:
            if n not in frames:
                f.write(f'  {key(n)}: require("./{n}.webp"),\n')
        f.write("} as const;\n\nexport const turns = {\n")
        for t, names in frames.items():
            f.write(f"  {t}: [\n" + "".join(f'    require("./{n}.webp"),\n' for n in names) + "  ],\n")
        f.write("} as const;\n\n/** Width divided by height of every picture. */\nexport const ratio = {\n")
        for n, (w, h) in sizes.items():
            f.write(f"  {key(n)}: {w / h:.4f},\n")
        f.write("} as const;\n\n/** Where the screen lies in the stage pictures, as fractions of the picture. */\n")
        f.write("export const stageScreen = " + "{ " + ", ".join(f"{k}: {v:.4f}" for k, v in screen.items()) + " };\n\n")
        f.write("/** Lays the middle picture of the turning ticket on the splash picture: width as a part of the splash width, and offset. */\n")
        f.write("export const splashFit = { " + ", ".join(f"{k}: {v:.4f}" for k, v in fit.items()) + " };\n\n")
        f.write("export type PictureName = keyof typeof pictures;\nexport type TurnName = keyof typeof turns;\n")


def on(colour, im, shadow=0.0):
    ground = Image.new("RGBA", im.size, colour)
    if shadow:
        s = Image.new("RGBA", im.size, (10, 30, 90, 0))
        s.putalpha(im.getchannel("A").point(lambda v: int(v * shadow)))
        s = s.filter(ImageFilter.GaussianBlur(im.width * 0.028))
        moved = Image.new("RGBA", im.size, (0, 0, 0, 0))
        moved.paste(s, (0, int(im.width * 0.035)))
        ground.alpha_composite(moved)
    ground.alpha_composite(im)
    return ground


def centred(im, size, width):
    """Crop to the drawing and put it exactly in the middle, `width` of the canvas wide."""
    im = im.crop(alpha_box([im]))
    w = int(size * width)
    im = im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(im, ((size - im.width) // 2, (size - im.height) // 2))
    return out


def light_of(im):
    return np.asarray(im).astype(float)[..., :3] @ [0.30, 0.55, 0.15]


def words_of(im):
    """Where the words are, from 0 to 1. Nothing else on the ticket is nearly black."""
    return np.clip((60 - light_of(im)) / 40, 0, 1)


def icons():
    save_icon = lambda im, n: im.save(os.path.join(ICONS, n), optimize=True)
    art = centred(load("icon"), 1024, 0.88)
    save_icon(on(AZUR, art, 0.42).convert("RGB"), "ios-light.png")
    save_icon(art, "ios-dark.png")
    grey = (np.clip((light_of(art) - 70) / 120, 0, 1) * 215 + 40) * (1 - words_of(art))
    tinted = Image.fromarray(np.dstack([grey, grey, grey, np.asarray(art)[..., 3]]).astype("uint8"))
    save_icon(on("#000000", tinted).convert("RGB"), "ios-tinted.png")      # Expo would fill what is see-through with white
    front = centred(load("icon"), 1024, 0.59)             # Android cuts the picture to a circle or a rounded square
    save_icon(front, "adaptive-icon.png")
    light = np.clip((light_of(front) - 110) / 70, 0, 1)
    # This one has a single colour, so the words are cut out of the ticket.
    mono = np.dstack([np.full(light.shape, 255.0)] * 3 + [np.asarray(front)[..., 3] * (0.5 + 0.5 * light) * (1 - words_of(front))])
    save_icon(Image.fromarray(mono.astype("uint8")), "adaptive-mono.png")
    save_icon(centred(load("splash"), 1024, SPLASH_ART), "splash.png")


if __name__ == "__main__":
    if "icons" in sys.argv[2:]:
        icons()
    else:
        pictures()
        icons()

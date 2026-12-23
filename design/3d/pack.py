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
FLOATING = ["ticket-concert", "ticket-match", "ticket-festival", "pass"]      # these get a shadow on whatever is behind them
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


def shadow_of(im, strength, colour=(10, 30, 90)):
    """What the object keeps from the light, soft and a little lower than the object itself. It is blue, for a blue page."""
    dark = Image.new("RGBA", im.size, (*colour, 0))
    dark.putalpha(im.getchannel("A").point(lambda v: int(v * strength)))
    dark = dark.filter(ImageFilter.GaussianBlur(im.width * 0.028))
    moved = Image.new("RGBA", im.size, (*colour, 0))
    moved.paste(dark, (0, int(im.width * 0.035)))
    return moved


def floating(name):
    """The object with its shadow, and where the object itself lies in the new picture, as fractions of it."""
    im = load(name)
    if name == "pass":                                  # its strap runs out of the picture, and the app needs the card
        card = json.load(open(os.path.join(OUT, "pass.json")))
        box = [card["left"] * im.width, card["top"] * im.height, card["right"] * im.width, card["bottom"] * im.height]
        x0, y0, x1, y1 = alpha_box([im])
        im, box = im.crop((x0, y0, x1, y1)), [box[0] - x0, box[1] - y0, box[2] - x0, box[3] - y0]
        side, top = round(im.width * 0.075), 0
    else:
        im = im.crop(alpha_box([im]))
        box = [0, 0, im.width, im.height]
        side = top = round(im.width * 0.075)
    below = round(im.width * 0.11)
    # Blurring needs something above the cut strap, or its shadow would fade there.
    room = Image.new("RGBA", (im.width + 2 * side, im.height + top + below + 200), (0, 0, 0, 0))
    room.paste(im, (side, 200 + top))
    if not top:
        room.paste(im.crop((0, 0, im.width, 1)).resize((im.width, 200)), (side, 0))
    # The pass also hangs on the plain pages. In the dark a blue shadow would shine there.
    whole = shadow_of(room, 0.3, (6, 8, 16)) if name == "pass" else shadow_of(room, 0.36)
    whole.alpha_composite(room)
    whole = whole.crop((0, 200, whole.width, whole.height))
    w, h = whole.size
    return whole, {"left": (box[0] + side) / w, "top": (box[1] + top) / h, "right": (box[2] + side) / w, "bottom": (box[3] + top) / h}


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
    body = {}
    for n in FLOATING:
        im, body[n] = floating(n)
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
        f.write("/** Where the object itself lies in a picture that has its shadow around it, as fractions of the picture. Of the pass: its card. */\n")
        f.write("export const body = {\n")
        for n, box in body.items():
            f.write(f"  {key(n)}: {{ " + ", ".join(f"{k}: {v:.4f}" for k, v in box.items()) + " },\n")
        f.write("} as const;\n\n")
        f.write("/** Lays the middle picture of the turning ticket on the splash picture: width as a part of the splash width, and offset. */\n")
        f.write("export const splashFit = { " + ", ".join(f"{k}: {v:.4f}" for k, v in fit.items()) + " };\n\n")
        f.write("export type PictureName = keyof typeof pictures;\nexport type TurnName = keyof typeof turns;\n")


def on(colour, im, shadow=0.0):
    ground = Image.new("RGBA", im.size, colour)
    if shadow:
        ground.alpha_composite(shadow_of(im, shadow))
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

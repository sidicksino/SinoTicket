"""
Prepares the stand-in photographs (used when an event has no picture of its own, or its link is dead).

    python design/prints.py FOLDER          needs Pillow and numpy

The photographs were made with Google Flow (Nano Banana 3). They are AI pictures of nobody in particular.
Whites are pushed to pure white, because white is where the paper shows.
"""
import glob
import os
import sys

import numpy as np
from PIL import Image

SRC = sys.argv[1]
TO = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "prints")
NAMES = {"9": "guitar", "2": "synth", "4": "kick", "3": "dancer", "8": "drum", "6": "microphones", "5": "drape", "7": "crowd"}

os.makedirs(TO, exist_ok=True)
for number, name in NAMES.items():
    path = glob.glob(os.path.join(SRC, f"{number} - *.jpg"))[0]
    im = Image.open(path).convert("L")
    im = im.resize((960, round(960 * im.height / im.width)), Image.LANCZOS)
    a = np.asarray(im).astype(float) / 255
    a = np.clip((a - 0.02) / 0.91, 0, 1)
    out = Image.fromarray((a * 255).astype("uint8"))
    out.save(os.path.join(TO, name + ".webp"), "WEBP", quality=80, method=6)
    print(name, out.size, os.path.getsize(os.path.join(TO, name + ".webp")) // 1024, "KB")

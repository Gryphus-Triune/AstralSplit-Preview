"""Build or verify the self-contained AstralSplit preview using the checked-in sources."""
import argparse
from base64 import b64encode
from hashlib import sha256
from html import escape
from io import BytesIO
import json
from pathlib import Path
import re

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "src"
ART = SOURCE / "art"
SCRIPTS = (
    "model.js", "formation.js", "traffic.js", "geometry.js", "selection-flight.js", "gpu.js", "compat.js", "switch-glass.js",
    "switch.js", "held-controls.js", "ui.js", "window-flight.js", "boot.js",
)
SHADERS = (
    "sky", "lens", "core", "glass", "switch-optics", "film", "solar-vertex",
    "solar-fragment", "stroke-vertex", "stroke-fragment",
)


def data_url(mime, data):
    return f"data:{mime};base64," + b64encode(data).decode("ascii")


def png_url(image):
    stream = BytesIO()
    image.save(stream, "PNG")
    return data_url("image/png", stream.getvalue())


def translate_film(hlsl):
    """Translate the shared milestone shader, leaving its numerical constants intact."""
    source = hlsl.split("// WPF entries")[0]
    source = re.sub(r"\[(?:loop|branch|unroll|flatten)\]", "", source)
    source = re.sub(r"\bstatic const\b", "const", source)
    names = (
        ("float2x2", "mat2"), ("float4", "vec4"), ("float3", "vec3"), ("float2", "vec2"),
        ("frac", "fract"), ("lerp", "mix"), ("atan2", "atan"), ("fmod", "mod"),
        ("active", "emitting"), ("sample", "probe"), ("input", "inp"),
        ("output", "outp"), ("rsqrt", "inversesqrt"),
    )
    for old, new in names:
        source = re.sub(r"\b" + old + r"\b", new, source)
    source = re.sub(r"\((vec[234])\)\(([\d.]+)\)", r"\1(\2)", source)
    source = re.sub(r"\((vec[234])\)([\d.]+)", r"\1(\2)", source)
    source = source.replace("vec3 light=0.0;", "vec3 light=vec3(0.0);")
    source = source.replace("cover=0;", "cover=0.0;")
    return source.replace("pow(saturate(1.0-exp(-1.12*max(light,0.0))),.477)",
                          "pow(saturate(1.0-exp(-1.12*max(light,0.0))),vec3(.477))")


def taskbar_sweep():
    """Bake the sixteen taskbar highlights along the native icon's disk ridge."""
    orbit = (
        (.12,.54), (.23,.56), (.34,.57), (.45,.58), (.56,.58), (.67,.57), (.78,.55), (.88,.52),
        (.79,.50), (.71,.45), (.65,.37), (.56,.32), (.46,.31), (.38,.36), (.31,.44), (.24,.50),
    )
    with Image.open(ART / "tray-horizon.png") as image:
        origin = np.asarray(image.convert("RGBA"))
    height, width = origin.shape[:2]
    yy, xx = np.mgrid[:height, :width]
    xx, yy = (xx + .5) / width, (yy + .5) / height
    mask = np.clip((origin[:, :, 0].astype(float) - 30) / 120, 0, 1) * (origin[:, :, 3] > 0)
    atlas = Image.new("RGBA", (width * 4, height * 4))
    for i, (hx, hy) in enumerate(orbit):
        tx, ty = orbit[i - 1]
        dx, dy = hx - tx, hy - ty
        u = np.clip(((xx - tx) * dx + (yy - ty) * dy) / (dx * dx + dy * dy), 0, 1)
        light = (.65 if i in (0, 15) else 1) * mask * (.18 + .82 * u)
        light *= np.exp(-((xx - tx - u * dx)**2 + (yy - ty - u * dy)**2) / .008)
        pixels = origin.copy()
        for channel, ceiling in enumerate((255, 249, 198)):
            base = origin[:, :, channel]
            pixels[:, :, channel] = base + np.rint(np.maximum(0, ceiling - base.astype(float)) * light)
        atlas.paste(Image.fromarray(pixels), (i % 4 * width, i // 4 * height))
    return atlas


def build():
    images = {}
    for asset in sorted(ART.iterdir()):
        if asset.suffix in (".png", ".jpg"):
            mime = "image/jpeg" if asset.suffix == ".jpg" else "image/png"
            images[asset.stem] = data_url(mime, asset.read_bytes())
    images["task-sweep"] = png_url(taskbar_sweep())
    with Image.open(ART / "AstralSplit.ico") as icon:
        favicon = png_url(icon.ico.getimage((64, 64)))

    film = translate_film((SOURCE / "MilestoneFilm.hlsl").read_text(encoding="utf-8-sig"))
    shaders = {name: (SOURCE / (name + ".glsl")).read_text(encoding="utf-8").replace("/* FILM_SOURCE */", film)
               for name in SHADERS}
    script = "\n".join((SOURCE / name).read_text(encoding="utf-8") for name in SCRIPTS)
    script_hash = "'sha256-" + b64encode(sha256(script.encode("utf-8")).digest()).decode("ascii") + "'"
    license_text = (ROOT / "LICENSE").read_bytes().decode("utf-8-sig")
    template = (SOURCE / "page.html").read_text(encoding="utf-8")
    substitutions = (
        ("<!--STYLE-->", (SOURCE / "ui.css").read_text(encoding="utf-8")),
        ("__SCRIPT_HASH__", script_hash), ("__ICON__", favicon),
        ("/*__PROGRAM__*/", script), ("__IMAGES__", json.dumps(images, separators=(",", ":"))),
        ("__SHADERS__", json.dumps(shaders, ensure_ascii=False).replace("</", "<\\/")),
        ("__LICENSE__", escape(license_text)),
    )
    for marker, content in substitutions:
        if marker not in template:
            raise ValueError("Missing template marker: " + marker)
        template = template.replace(marker, content)
    return template.encode("utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify the existing index.html without writing")
    args = parser.parse_args()
    page = build()
    target = ROOT / "index.html"
    if args.check:
        if not target.is_file() or target.read_bytes() != page:
            parser.exit(1, "index.html differs from the build\n")
    else:
        target.write_bytes(page)
    print(f"{sha256(page).hexdigest()}  index.html ({len(page):,} bytes)")


if __name__ == "__main__":
    main()

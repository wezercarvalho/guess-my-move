"""Monta os GIFs e PNGs de tutorial a partir dos quadros gravados por capture-tutorials.mjs.

Uso: python3 -I encode-tutorial-media.py manifest.json
O manifesto traz os quadros (PNG), o recorte em pixels CSS, a viewport, a largura final,
o intervalo entre quadros e o arquivo de saída (.gif ou .png). Requer Pillow.
"""

import json
import sys

from PIL import Image


def load(path, crop, viewport, width):
    frame = Image.open(path).convert("RGB")
    scale = frame.width / viewport["width"]
    x, y, w, h = (round(v * scale) for v in crop)
    frame = frame.crop((x, y, x + w, y + h))
    height = round(frame.height * width / frame.width)
    return frame.resize((width, height), Image.Resampling.LANCZOS)


def shared_palette(frames, colors):
    """Uma paleta para o GIF inteiro, tirada de uma amostra dos quadros: evita cintilação."""
    sample = frames[:: max(1, len(frames) // 12)]
    mosaic = Image.new("RGB", (sample[0].width, sample[0].height * len(sample)))
    for i, frame in enumerate(sample):
        mosaic.paste(frame, (0, i * frame.height))
    return mosaic.quantize(colors=colors, method=Image.Quantize.MEDIANCUT)


def main():
    with open(sys.argv[1], encoding="utf-8") as file:
        job = json.load(file)
    frames = [load(p, job["crop"], job["viewport"], job["width"]) for p in job["frames"]]
    if job["output"].endswith(".png"):
        frames[0].quantize(colors=256, method=Image.Quantize.MEDIANCUT).save(
            job["output"], optimize=True
        )
        return
    palette = shared_palette(frames, job["colors"])
    indexed = [f.quantize(palette=palette, dither=Image.Dither.NONE) for f in frames]
    indexed[0].save(
        job["output"],
        save_all=True,
        append_images=indexed[1:],
        duration=job["delay"],
        loop=0,
        optimize=True,
        disposal=1,
    )


if __name__ == "__main__":
    main()

"""Locate openings on individual WCC walls. Only read previously cached leaves."""
import argparse
from collections import Counter
import json
import math

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

from facade_roofs import RoofIndex
from facade_sheets import meshes, paint
from facade_sources import CACHE

PPM = 12


def walls(xyz, uv, texture, ppm=PPM, max_size=(480, 192), min_area=4):
    # Same UV rasteriser as the survey sheets, but keep the metre scale,
    # wall plane and absolute elevation. Never project through a bay or return.
    normals = np.cross(xyz[:, 1] - xyz[:, 0], xyz[:, 2] - xyz[:, 0])
    area = np.linalg.norm(normals, axis=1)
    groups = []
    for i in np.argsort(-area):
        if area[i] < .02 or abs(normals[i, 2]) > .02 * area[i]:
            continue
        xy = xyz[i, :, :2]
        axis = normals[i, :2] / np.linalg.norm(normals[i, :2])
        for origin, normal, ids in groups:
            if normal @ axis > .999 and np.max(abs((xy - origin) @ normal)) < .06:
                ids.append(i)
                break
        else:
            groups.append((xy[0], axis, [i]))
    for origin, normal, ids in groups:
        if area[ids].sum() < min_area * 2:
            continue
        right = np.array([-normal[1], normal[0]])
        xy, z = xyz[ids, :, :2] - origin, xyz[ids, :, 2]
        u = xy @ right
        w, h = math.ceil(np.ptp(u) * ppm), math.ceil(np.ptp(z) * ppm)
        if not (16 <= w <= max_size[0] and 22 <= h <= max_size[1]):
            continue
        projected = np.stack([(u - u.min()) * ppm, (z.max() - z) * ppm, xy @ normal], axis=2)
        pixels = np.zeros((h, w, 4), dtype=np.uint8)
        depth = np.full((h, w), -np.inf)
        for tri, tex in zip(projected, uv[ids]):
            paint(pixels, depth, tri, tex, texture)
        yield pixels, origin + u.min() * right, right, float(z.max())


def cached_walls(areas):
    index, seen = RoofIndex(), set()
    for service in areas:
        root = CACHE / service
        for page in sorted(root.glob("page-*.json")):
            for node in json.loads(page.read_text())["nodes"]:
                if node.get("children") or not node.get("mesh"):
                    continue
                draco = root / f'{node["mesh"]["geometry"]["resource"]}.drc'
                photo = root / f'{node["mesh"]["material"]["resource"]}.jpg'
                if not draco.exists() or not photo.exists():
                    continue
                texture = np.array(Image.open(photo).convert("RGBA"))
                for _, xyz, uv in meshes(node, draco.read_bytes()):
                    key = index.lookup(xyz.reshape(-1, 3))
                    if not key or key in seen:
                        continue
                    seen.add(key)
                    for wall in walls(xyz, uv, texture):
                        yield (key, *wall)


def detect(pixels, scores):
    valid = pixels[:, :, 3] > 0
    grey = pixels[:, :, :3].mean(2)
    labels, _ = ndimage.label((scores[0] < .45) & valid)
    for i, (ys, xs) in enumerate(ndimage.find_objects(labels), 1):
        x, y = xs.start, ys.start
        w, h = xs.stop - x, ys.stop - y
        if not (6 <= w <= 40 and 8 <= h <= 31 and .27 <= w/h <= 3):
            continue
        # Shadows and glimpses of gardens at the model boundary are
        # frequent false positives. Require a strip of real wall around it.
        if x < 2 or y < 2 or x+w+2 > valid.shape[1] or y+h >= len(pixels):
            continue
        if not valid[y-2:y+h, x-2:x+w+2].all() or (labels[ys, xs] == i).mean() < .74:
            continue
        rgb = pixels[ys, xs, :3].astype(float)
        if (rgb[:, :, 1] - rgb[:, :, 0] > 12).mean() > .35:
            continue
        contrast = grey[y:y+h, [x-2, x+w+1]].mean(0) - grey[ys, xs].mean()
        if min(contrast) < 6 or contrast.mean() < 17:
            continue
        window, door = scores[1:, ys, xs].mean((1, 2))
        if door > .6 and 21 <= h <= 30 and 8 <= w <= 17 and y+h >= len(pixels)-10:
            kind = "door"
        elif window > .72 and h <= 25 and y+h < len(pixels)-3:
            kind = "window"
        else:
            continue
        yield [kind, x, y, w, h]


def predict(net, batch, dev):
    import torch
    width = max(p.shape[1] for _, p, *_ in batch)
    height = max(p.shape[0] for _, p, *_ in batch)
    data = np.zeros((len(batch), 1, (height+19)//4*4, (width+19)//4*4), 'f4')
    for i, (_, pixels, *_) in enumerate(batch):
        valid = pixels[:, :, 3] > 0
        grey = pixels[:, :, :3].mean(2) / 255
        grey[~valid] = np.median(grey[valid]) if valid.any() else .5
        h, w = valid.shape
        data[i, 0, :h+16, :w+16] = np.pad(grey * 2 - 1, 8, mode="edge")
    with torch.inference_mode():
        probs = net(torch.from_numpy(data).to(dev)).softmax(1).cpu().numpy()
    for wall, scores in zip(batch, probs):
        key, pixels, origin, right, top = wall
        h, w = pixels.shape[:2]
        boxes = list(detect(pixels, scores[:, 8:8+h, 8:8+w]))
        yield key, pixels, boxes, dict(
            origin=origin.round(3).tolist(), right=right.round(6).tolist(),
            boxes=[[kind, round(x/PPM, 3), round((x+w)/PPM, 3),
                    round(top-(y+h)/PPM, 3), round(top-y/PPM, 3)]
                   for kind, x, y, w, h in boxes])


def main():
    import torch
    from opening_model import Openings, WEIGHTS, device

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--areas", nargs="+", default=["Newtown_3D_Buildings"])
    parser.add_argument("--limit", type=int, default=0, help="Stop after this many walls")
    args = parser.parse_args()
    if args.limit < 0:
        parser.error("--limit must be nonnegative")
    dev = device()
    net = Openings()
    net.load_state_dict(torch.load(WEIGHTS, map_location="cpu", weights_only=True))
    net.to(dev).eval()
    result, counts = {}, Counter()
    images, batch = [], []

    def flush():
        for key, pixels, boxes, record in predict(net, batch, dev):
            counts["walls"] += 1
            if boxes:
                result.setdefault(key, []).append(record)
                counts.update(box[0] for box in boxes)
            if len(images) < 120 and (boxes or counts["walls"] <= 32):
                image = Image.fromarray(pixels)
                draw = ImageDraw.Draw(image)
                for kind, x, y, w, h in boxes:
                    colour = "#48fc9c" if kind == "window" else "#ff9f22"
                    draw.rectangle((x, y, x+w-1, y+h-1), outline=colour)
                images.append(image)
        batch.clear()

    for i, wall in enumerate(cached_walls(args.areas)):
        if args.limit and i >= args.limit:
            break
        batch.append(wall)
        if len(batch) == 16:
            flush()
    if batch:
        flush()
    if not counts:
        raise ValueError("No matching cached walls")
    print(counts, len(result), "houses")
    preview = Image.new("RGB", (1000, math.ceil(len(images)/4)*132), "#242424")
    for i, image in enumerate(images):
        image.thumbnail((246, 128))
        preview.paste(image, (i%4*250, i//4*132), image)
    prefix = "preview" if args.limit else "openings"
    preview.save(CACHE / f"{prefix}.png")
    output = CACHE / f"{prefix}.json"
    tmp = output.with_suffix(".tmp")
    tmp.write_text(json.dumps(result, sort_keys=True))
    tmp.replace(output)


if __name__ == "__main__":
    main()

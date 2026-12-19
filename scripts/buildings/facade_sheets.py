"""Rectify atlas triangles to four elevations per WCC building, in bounded batches."""
import argparse
import hashlib
import io
import json
from concurrent.futures import ThreadPoolExecutor

import DracoPy
import numpy as np
from PIL import Image
from rasterio.warp import transform

from facade_roofs import RoofIndex
from facade_sources import CACHE, PILOT, assets, catalogue, leaves, sample

WIDTH, HEIGHT, ROWS = 160, 96, 12


def meshes(node, data):
    mesh = DracoPy.decode(data)
    xyz = mesh.points + node["obb"]["center"]
    xyz[:, :2] = np.array(transform("EPSG:3857", "EPSG:2193", *xyz[:, :2].T)).T
    uv = mesh.tex_coord.astype(float)
    generic = {a["num_components"]: a["data"] for a in mesh.attributes if a["attribute_type"] == 4}
    if 4 in generic:
        region = generic[4].astype(float) / 65535
        uv = region[:, :2] + uv * (region[:, 2:] - region[:, :2])
    # A texture can be shared by several houses. Keep UVs attached to
    # their original triangle corners, even for coincident positions.
    features = generic[1][:, 0][mesh.faces]
    if np.any(features != features[:, :1]):
        raise ValueError("Triangle crosses WCC feature IDs")
    for feature in np.unique(features):
        faces = mesh.faces[features[:, 0] == feature]
        yield int(feature), xyz[faces], uv[faces]


def paint(canvas, depth, tri, uv, texture):
    # Orthographic camera, barycentric texture coordinates and a depth
    # buffer so a projecting room hides the wall behind it.
    lo = np.maximum(0, np.floor(tri[:, :2].min(0)).astype(int))
    hi = np.minimum(canvas.shape[1::-1], np.ceil(tri[:, :2].max(0)).astype(int))
    if np.any(hi <= lo):
        return
    x0, y0 = lo
    x1, y1 = hi
    a, b, c = tri
    u, v = b - a, c - a
    det = u[0] * v[1] - u[1] * v[0]
    if abs(det) < 0.01:
        return
    y, x = np.ogrid[y0:y1, x0:x1]
    x = x + 0.5 - a[0]
    y = y + 0.5 - a[1]
    s, t = (x * v[1] - y * v[0]) / det, (y * u[0] - x * u[1]) / det
    z = a[2] + s * u[2] + t * v[2]
    region = depth[y0:y1, x0:x1]
    mask = (s >= 0) & (t >= 0) & (s + t <= 1) & (z > region)
    region[mask] = z[mask]
    coords = uv[0] + s[mask, None] * (uv[1] - uv[0]) + t[mask, None] * (uv[2] - uv[0])
    size = np.array(texture.shape[1::-1])
    px, py = np.clip(coords * size, 0, size - 1).astype(int).T
    canvas[y0:y1, x0:x1][mask] = texture[py, px]


def elevations(tris, uv, texture):
    normals = np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0])
    area = np.linalg.norm(normals, axis=1)
    wall = (area > 0.01) & (abs(normals[:, 2]) < area * 0.02)
    if not wall.any():
        return None
    points = tris[wall].copy()
    points -= points.mean(axis=(0, 1))
    normals = normals[wall, :2] / area[wall, None]
    axis = normals[area[wall].argmax()]
    out = np.zeros((HEIGHT, 4 * WIDTH, 4), dtype=np.uint8)
    # Project each wall onto the nearest of four orthogonal views.
    for side in range(4):
        right = np.array([-axis[1], axis[0]])
        local = np.stack([points[:, :, :2] @ right, -points[:, :, 2],
                          points[:, :, :2] @ axis], axis=2)
        visible = normals @ axis >= np.sqrt(0.5) - 1e-6
        axis = right
        if not visible.any():
            continue
        xy = local[:, :, :2]
        lo, hi = xy.min(axis=(0, 1)), xy.max(axis=(0, 1))
        scale = min((WIDTH - 2) / max(hi[0] - lo[0], 0.01),
                    (HEIGHT - 2) / max(hi[1] - lo[1], 0.01))
        xy[:] = (xy - (lo + hi) / 2) * scale + [WIDTH / 2, HEIGHT / 2]
        depth = np.full((HEIGHT, WIDTH), -np.inf)
        canvas = out[:, side * WIDTH:(side + 1) * WIDTH]
        for tri, tex in zip(local[visible], uv[wall][visible]):
            paint(canvas, depth, tri, tex, texture)
    return out


def sheets(service, nodes, index, seen):
    root = CACHE / "sheets" / service
    root.mkdir(parents=True, exist_ok=True)
    batch, records = [], []

    def save():
        # A larger sample can change the last sheet. Key the embedding
        # cache by pixels so older feature vectors can never shift rows.
        pixels = np.vstack([image for image, _ in batch])
        name = hashlib.sha256(pixels).hexdigest()[:24] + ".png"
        if not (root / name).exists():
            Image.fromarray(pixels).save(root / name, compress_level=1)
        for row, (_, record) in enumerate(batch):
            records.append(dict(record, sheet=f"{service}/{name}", row=row))
        batch.clear()

    for node, (draco, jpg) in nodes:
        with Image.open(io.BytesIO(jpg)) as image:
            texture = np.array(image.convert("RGBA"))
        for feature, xyz, uv in meshes(node, draco):
            key = index.lookup(xyz.reshape(-1, 3))
            if key is None or key in seen:
                continue
            image = elevations(xyz, uv, texture)
            if image is None:
                continue
            seen.add(key)
            batch.append((image, dict(key=key, node=node["index"], feature=feature)))
            if len(batch) == ROWS:
                save()
    if batch:
        save()
    return records


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--areas", nargs="+", default=PILOT, help="Suburb names, or all")
    parser.add_argument("--newtown-examples", action="store_true",
                        help="Also cache the six Newtown leaves used for close-up evaluation")
    parser.add_argument("--workers", type=int, choices=range(1, 7), default=4)
    parser.add_argument("--limit", type=int, default=128, help="Leaves per area, 0 for all")
    args = parser.parse_args()
    if args.limit < 0:
        parser.error("--limit must be nonnegative")
    services = catalogue()
    if args.areas != ["all"] and not set(args.areas) <= services.keys():
        parser.error("Unknown area. Choose from " + ", ".join(sorted(services)))
    index = RoofIndex()
    records, seen = [], set()
    with ThreadPoolExecutor(args.workers) as pool:
        for name in sorted(services) if args.areas == ["all"] else args.areas:
            service = services[name]
            nodes = leaves(service, pool)
            batch = sample(service, nodes, args.limit)
            if name == "Newtown" and args.newtown_examples:
                extra = {4, 5, 13, 16, 29, 835} - {n["index"] for n in batch}
                batch.extend(n for n in nodes if n["index"] in extra)
            print(name, len(batch), "of", len(nodes), "leaves")

            def fetch(node):
                return node, assets(service, node)

            # Bound outstanding decoded responses even on large suburbs.
            found = []
            for start in range(0, len(batch), 48):
                chunk = batch[start:start + 48]
                found.extend(sheets(service, pool.map(fetch, chunk), index, seen))
            print(len(found), "matched models")
            records.extend(found)
    (CACHE / "sheets.json").write_text(json.dumps(records))


if __name__ == "__main__":
    main()

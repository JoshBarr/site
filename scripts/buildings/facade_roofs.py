"""Build a house-sized roof index. Labels come only from WCC's character survey."""
import json
import math
from collections import Counter

import numpy as np
from scipy.spatial import cKDTree

from build_character import match, survey
from build_roof_tones import DUMP, read_dump
from facade_sources import CACHE

INDEX = CACHE / "roofs.npz"
LABELS = CACHE / "labels.json"


def family(record):
    style = record["Arch_style"]
    if "Bay Villa" in style:
        return "bay"
    if "Bungalow" in style or style.startswith("Arts and Crafts"):
        return "bungalow"
    if style.startswith(("Victorian ", "Edwardian ")):
        return "villa"
    if style == "Post 1930":
        return "later"
    # Too few examples of the remaining styles to train a family.
    return None


def labels(roofs):
    features = survey()
    # Keep the explicitly dated newer houses as counterexamples. A missing
    # style alone says nothing about age. Never write these to character.json.
    for f in features:
        a = f["attributes"]
        if not a["Arch_style"] and a["Derived_Age"] == "Post 1930":
            a["Arch_style"] = "Post 1930"
    return {key: [family(a), a["Character_Area"]] for key, a in match(features, roofs).items()
            if family(a)}


def roof_features(t, height):
    """Rotation-independent plan, slopes and roofline. No address or survey inputs."""
    edges = t[:, 1:] - t[:, :1]
    normals = np.cross(edges[:, 0], edges[:, 1])
    area = np.abs(normals[:, 2]) / 2
    total = area.sum()
    if not 50 <= total <= 450:
        return None
    weight = area / total
    pitch = np.degrees(np.arctan2(np.hypot(normals[:, 0], normals[:, 1]), 2 * area))
    mean = weight @ pitch
    slopes = [weight[pitch < threshold].sum() for threshold in (5, 15, 25, 35, 45)]
    # A compact hipped roof has fewer principal aspects than a complex bay villa.
    angle = np.arctan2(normals[:, 0], normals[:, 1])
    aspects = [abs((weight * (pitch > 5)) @ np.exp(1j * k * angle)) for k in (1, 2, 4)]
    xy = t[:, :, :2].reshape(-1, 2)
    axis = np.linalg.eigh(np.cov(xy.T, aweights=weight.repeat(3)))[1]
    width, length = sorted(np.ptp(xy @ axis, axis=0))
    z = t[:, :, 2]
    return [height, total, width, length, width / length, total / (width * length),
            len(t), weight.max(), weight @ weight, np.ptp(z),
            z.max() - weight @ z.mean(axis=1), mean, weight @ ((pitch - mean) ** 2),
            *slopes, *aspects]


def build():
    CACHE.mkdir(parents=True, exist_ok=True)
    roofs = read_dump(DUMP)
    targets = labels(roofs)
    keys, bounds, features = [], [], []
    for key, e, n, height, t in roofs:
        if not key.startswith("w") or not 3.2 <= height <= 13:
            continue
        values = roof_features(t, height)
        if values is None:
            continue
        keys.append(f"{key}@{math.floor(e)},{math.floor(n)}")
        xy = t[:, :, :2].reshape(-1, 2) + [e, n]
        bounds.append([*xy.min(0), *xy.max(0)])
        features.append(values)
    if len(keys) != len(set(keys)):
        raise ValueError("Ambiguous WCC keys")
    targets = {key: targets[key] for key in keys if key in targets}
    print(len(keys), "house-sized models", Counter(x[0] for x in targets.values()))
    np.savez(INDEX, keys=keys, bounds=bounds, features=features)
    LABELS.write_text(json.dumps(targets, sort_keys=True))


class RoofIndex:
    def __init__(self):
        with np.load(INDEX) as data:
            self.keys = data["keys"]
            self.tree = cKDTree(data["bounds"])

    def lookup(self, xyz):
        # Textured and ward meshes share vertices but not resource IDs.
        # Require all four limits of the roof plan to agree within 10 cm.
        xy = xyz[:, :2]
        hits = self.tree.query_ball_point([*xy.min(0), *xy.max(0)], 0.1, p=np.inf)
        return str(self.keys[hits[0]]) if len(hits) == 1 else None


if __name__ == "__main__":
    build()

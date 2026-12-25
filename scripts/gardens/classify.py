"""
Tells planting from lawn and hard surfaces in LINZ's aerial photos.

A quadratic logistic fit on each pixel's colour, its texture over 1 to 3 m,
and the lidar's height there, taught by the strokes in samples.py. It takes a
few seconds, so it's fitted afresh each time and nothing is stored.

  .venv-terrain/bin/python scripts/gardens/classify.py

prints how it does on photos it wasn't taught from.
"""

import sys
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from pathlib import Path

import numpy as np
from scipy import ndimage
from scipy.optimize import minimize

sys.path.insert(0, str(Path(__file__).resolve().parent))
import photos
from samples import SAMPLES

PLANT, LAWN, HARD = range(3)
# Lidar above this, m, says only that it's tall: the survey's older than the
# photos, and a tree may have grown or gone.
TALL = 1.2
RIDGE = 1e-2
MOST_SAMPLES = 12000


def features(rgb, height, at):
    """One row for each pixel that `at` marks."""
    band = rgb.astype(np.float32) + 1
    red, green, blue = band
    total = band.sum(axis=0)
    light = 0.3 * red + 0.59 * green + 0.11 * blue

    def mean(a, size):
        return ndimage.uniform_filter(a, size, mode="nearest")

    def rough(size):
        middle = mean(light, size)
        return np.sqrt(np.maximum(mean(light * light, size) - middle**2, 0)) / (middle + 8)

    leaf = (2 * green - red - blue) / total
    warm = (red - blue) / total
    low = np.clip(height, 0, TALL)
    rough5 = rough(5)
    leaf5 = mean(leaf, 5)
    columns = (
        leaf, leaf5, warm, mean(warm, 5),
        np.log(light), np.log(mean(light, 5)), np.log(mean(light, 3) / mean(light, 31)),
        rough(3), rough5, rough(9), np.log(rough5 + 0.01),
        np.sqrt(np.maximum(mean((leaf - leaf5) ** 2, 5), 0)),
        (band.max(axis=0) - band.min(axis=0)) / band.max(axis=0),
        low, ndimage.gaussian_filter(low, 2), np.abs(low - mean(low, 7)),
    )
    return np.stack([c[at] for c in columns], axis=-1)


def expand(rows):
    i, j = np.triu_indices(rows.shape[1])
    return np.concatenate([np.ones_like(rows[:, :1]), rows, rows[:, i] * rows[:, j]], axis=1)


class Model:
    def __init__(self, rows, kinds):
        self.middle, self.spread = rows.mean(axis=0), rows.std(axis=0) + 1e-6
        known = expand(self.scaled(rows)).astype(np.float64)
        truth = np.eye(3)[kinds]
        # Between counting every pixel alike and every class.
        share = np.sqrt(len(kinds) / (3 * truth.sum(axis=0)))[kinds]
        share /= share.sum()
        shape = known.shape[1], 3

        def loss(flat):
            weights = flat.reshape(shape)
            p = self.shares(known @ weights)
            free = weights.copy()
            free[0] = 0
            wrong = -(share * np.log((p * truth).sum(axis=1) + 1e-12)).sum()
            slope = known.T @ ((p - truth) * share[:, None]) + 2 * RIDGE * free
            return wrong + RIDGE * (free**2).sum(), slope.ravel()

        fitted = minimize(
            loss, np.zeros(shape).ravel(), jac=True, method="L-BFGS-B", options={"maxiter": 300}
        )
        weights = fitted.x.reshape(shape).astype(np.float32)
        count = rows.shape[1]
        self.level, self.slope = weights[0], weights[1 : count + 1]
        # The squares as a matrix a class: much quicker than a column each.
        self.bend = np.zeros((3, count, count), np.float32)
        self.bend[:, *np.triu_indices(count)] = weights[count + 1 :].T

    def scaled(self, rows):
        return np.clip((rows - self.middle) / self.spread, -4, 4)

    @staticmethod
    def shares(scores):
        p = np.exp(scores - scores.max(axis=1, keepdims=True))
        return p / p.sum(axis=1, keepdims=True)

    def __call__(self, rows):
        """How likely each row's planting, lawn and hard."""
        out = np.empty((len(rows), 3), np.float32)
        for i in range(0, len(rows), 1 << 17):
            part = slice(i, i + (1 << 17))
            x = self.scaled(rows[part]).astype(np.float32)
            scores = self.level + x @ self.slope
            for kind, bend in enumerate(self.bend):
                scores[:, kind] += np.einsum("ij,ij->i", x @ bend, x)
            out[part] = self.shares(scores)
        return out


def stroke(size, line, pixel):
    """Pixels within a stroke: x, y, x2, y2, width, or x, y, width for a dot."""
    *ends, width = line
    x0, y0, x1, y1 = ends if len(ends) == 4 else ends * 2
    y, x = (np.mgrid[:size, :size] + 0.5) * pixel
    dx, dy = x1 - x0, y1 - y0
    along = np.clip(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy or 1), 0, 1)
    return np.hypot(x - x0 - along * dx, y - y0 - along * dy) <= width / 2


def taught(sample, pixel=photos.PIXEL):
    """A sample photo's stroked pixels and what they are."""
    east, north, size, strokes = sample
    rgb, height = photos.square(east, north, size, pixel=pixel)
    rows, kinds = [], []
    for kind, lines in enumerate(strokes):
        at = np.zeros(height.shape, bool)
        for line in lines:
            at |= stroke(len(at), line, pixel)
        at &= rgb.any(axis=0)
        # A finer photo has more pixels to a stroke, not more to teach.
        rows.append(features(rgb, height, at)[:: round((photos.PIXEL / pixel) ** 2)])
        kinds.append(np.full(len(rows[-1]), kind))
    return np.concatenate(rows), np.concatenate(kinds)


def lessons(pixel=photos.PIXEL):
    with ThreadPoolExecutor(8) as pool:
        return dict(zip(SAMPLES, pool.map(partial(taught, pixel=pixel), SAMPLES.values())))


def fit(known):
    rows, kinds = (np.concatenate(part) for part in zip(*known))
    pick = np.random.default_rng(0).permutation(len(kinds))[:MOST_SAMPLES]
    return Model(rows[pick], kinds[pick])


def main():
    for pixel in (photos.PIXEL, photos.FINE):
        print(pixel, "m a pixel")
        judge(lessons(pixel))


def judge(known):
    names = list(known)
    score = np.zeros((3, 3), int)
    for held in (names[i::5] for i in range(5)):
        model = fit([known[n] for n in names if n not in held])
        for name in held:
            rows, kinds = known[name]
            np.add.at(score, (kinds, model(rows).argmax(axis=1)), 1)
    print("held out, rows are plant, lawn, hard as labelled:\n", score)
    print(
        f"{np.trace(score) / score.sum():.3f} right; planting: precision "
        f"{score[0, 0] / score[:, 0].sum():.3f}, recall {score[0, 0] / score[0].sum():.3f}"
    )


if __name__ == "__main__":
    main()

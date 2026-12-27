"""How pale each house's walls are painted, from the council's own photos of
them, for build_tiles.mjs to put in its seed (seedOf there). The scene is
greyscale, so only how light the paint is matters: white weatherboard, cream
plaster, brick, black stain.

  .cache/facades/venv/bin/python scripts/buildings/sample_faces.py
  .cache/facades/venv/bin/python scripts/buildings/build_wall_tones.py [check]

The photos have the day's light in them, and shade is the trouble: a white
wall in it is darker than a brown one in the sun. So:
  - the light on walls facing each way is fitted block by block, as what makes
    each house's sides most alike. They were flown at different times: most in
    the morning, some in the afternoon, and Tawa part and part;
  - a house's sunny sides and its shaded ones are described apart, by how
    light and how blue they are (shade is lit by the sky alone);
  - so is its palest side: a pale house behind trees has a patch in the sun
    somewhere, and a black one hasn't;
  - and how red it is beside the pale walls facing the same way. In the shade
    brick is as dark as black paint, and that's all that tells them apart;
  - three small regressions, averaged, turn that into a grade, 0 for black to
    10 for white. They learn from wall_grades.json, graded by eye (by Claude)
    from their photos: 232 houses drawn at random in five suburbs, and 316
    buildings of every size from all over that look dark, which black ones
    hide among.
Averaged guesses bunch in the middle, so they're spread again to the range the
houses drawn at random have. That's done among houses seen about as well as
each other: one behind trees shows mostly shade, and would be called dark for
it. But no guess is spread darker than others like it turned out (DARKEST), or
a twentieth of every suburb would be black, brick and all. The graded ones keep
their own. `check` grades each suburb by the others'.

There are no such photos past Wellington City, and aerial ones look straight
down. A house there, or one whose photos are all leaves, gets a grade drawn
from the city's own spread.

Output: .cache/buildings/wall_tones.json
  {"levels": 32, "spread": [every level, evenly by how common it is],
   "tones": {"w<id>@<e>,<n>": 0..31, …}}
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree
from sklearn.ensemble import ExtraTreesRegressor
from sklearn.linear_model import RidgeCV
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVR

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_roof_tones import CACHE, DUMP, key_of, read_dump  # noqa: E402
from sample_faces import BLUES, LIGHTS, OUT as FACES, SIDES  # noqa: E402

GRADES = Path(__file__).with_name("wall_grades.json")
OUT = CACHE / "wall_tones.json"
LEVELS = 32
# The grades of the first level and the last: WALL in wall.ts is their greys.
BLACK, WHITE = 1.5, 9.25
FEWEST = 40  # Points on a side, or on all of one kind, to go by.
MATCH = 0.3  # The photographed model is the scene's if its plan is this near, m.
WARM = 6  # Steps of blue under this are sunlight, if they're also
BRIGHT = 14  # this far up the steps of light.
# Grades up to these are rare, and count for this much more.
RARE = ((3, 5), (6.2, 2))
# How dark a guess can be made: guesses, and grades.
DARKEST = ((3, 3.65, 4.5, 5.5), (1.75, 2.6, 3.8, 5))
BLOCK = 400  # The light is fitted to squares this big, m,
FEW = 100  # as much by the whole suburb's as if it were this many buildings.
PALER = (-1.5, -1, -0.5, 0)  # Steps up to the suburb's own light, log.
PALE = -0.2  # And a wall over this much of it is pale.
# How well a house is seen: points on its sunny walls, and leaves' share there.
SUNLIT, LEAFY = (40, 120, 300, 800), (0.1, 0.25, 0.45)


def middles(edges):
    return (edges[1:] + edges[:-1]) / 2


def load(service):
    """A suburb's sides, and which of its buildings each is on."""
    z = np.load(FACES / f"{service}.npz")
    rows = z["rows"]
    side = dict(zip(json.loads(str(z["fields"])), rows.T))
    plans, owner = np.unique(np.round(rows[:, :4], 1), axis=0, return_inverse=True)
    return side, z["points"].astype("f4"), plans, owner.ravel()


def light_by_way(side, owner, count):
    """Log light on a wall facing each way, from north by east."""
    i = np.flatnonzero((side["side"] < SIDES) & (side["kept"] > 60)
                       & (side["kept"] > 0.4 * side["count"]))
    way = side["side"][i].astype(int)
    seen = np.log(np.maximum(side["p75"][i], 3e-3))
    weight = np.minimum(np.sqrt(side["kept"][i]), 30)
    total = np.maximum(np.bincount(owner[i], weight, count), 1e-9)
    light = np.zeros(SIDES)
    for _ in range(30):
        paint = np.bincount(owner[i], weight * (seen - light[way]), count) / total
        off = seen - paint[owner[i]]
        light = (light + [np.median(off[way == k]) if (way == k).any() else 0
                          for k in range(SIDES)]) / 2
        light = (light + (np.roll(light, 1) + np.roll(light, -1)) / 2) / 2
        light -= light.mean()
    return light


def light_on(side, plans, owner):
    """Log light on each side of each building, by its own block's."""
    whole = light_by_way(side, owner, len(plans))
    east, north = ((plans[:, :2] + plans[:, 2:4]) / 2 // BLOCK).astype(int).T
    _, block = np.unique(np.c_[east, north], axis=0, return_inverse=True)
    block = block.ravel()
    lights = []
    for k in range(block.max() + 1):
        own = np.flatnonzero(block == k)
        rows = block[owner] == k
        light = light_by_way({f: v[rows] for f, v in side.items()},
                             np.searchsorted(own, owner[rows]), len(own))
        lights.append((light * len(own) + whole * FEW) / (len(own) + FEW))
    lights = np.array(lights)
    way = np.minimum(side["side"], SIDES - 1).astype(int)
    halfway = (lights.max(1) + lights.min(1)) / 2
    return lights[block[owner], way], halfway[block[owner]], whole


def shares(counts, centres, wanted):
    """Quantiles of each row of counts, between its steps."""
    run = np.cumsum(counts, 1)
    total, own = run[:, -1], np.arange(len(counts))
    out = []
    for q in wanted:
        k = (run >= q * np.maximum(total, 1e-9)[:, None]).argmax(1)
        before = np.where(k > 0, run[own, k - 1], 0)
        part = (q * total - before) / np.maximum(counts[own, k], 1e-9)
        out.append(centres[k] + (part - 0.5) * (centres[1] - centres[0]))
    return np.stack(out, 1)


def redness(side, owner, count, on, exposure):
    """How red a building's walls are beside the pale ones facing the same way,
    on the whole and at most, and how light they are all together."""
    ok = ((side["side"] < SIDES) & (side["kept"] > 60)
          & (side["kept"] > 0.35 * side["count"]))
    way = np.minimum(side["side"], SIDES - 1).astype(int)
    red = np.log(np.maximum(side["red"], 2e-3) / np.maximum(side["blue"], 2e-3))
    pale = ok & (np.log(np.maximum(side["p75"], 3e-3)) - on - exposure > PALE)
    usual = np.array([np.median(red[pale & (way == k)]) if (pale & (way == k)).sum() > 5
                      else np.nan for k in range(SIDES)])
    red = red - np.where(np.isfinite(usual), usual, np.nanmedian(usual))[way]
    light = np.log(np.maximum(side["p60"], 2e-3)) - on - exposure
    weight = np.sqrt(side["kept"]) * ok
    total = np.bincount(owner, weight, count)
    most = np.full(count, -np.inf)
    np.maximum.at(most, owner[ok], red[ok])
    out = np.column_stack([
        *(np.bincount(owner, weight * v, count) / np.maximum(total, 1e-9)
          for v in (red, light)), most])
    out[total == 0] = np.nan
    return out


def palest(side, points, owner, count, on, clear, sunny, exposure):
    """What sets a black house apart from one in the shade: how light its
    palest side is, how much of its sunny ones is paler than each step, and how
    red those are. And how much of it is leaves."""
    clear, sunny = clear & (side["kept"] > FEWEST), sunny & (side["kept"] > FEWEST)
    out = []
    for share in ("p50", "p75", "p90"):
        most = np.full(count, -np.inf)
        light = np.log(np.maximum(side[share], 3e-3)) - on - exposure
        np.maximum.at(most, owner[clear], light[clear])
        out.append(np.where(np.isfinite(most), most, np.nan))
    cells = np.zeros((count, points.shape[1]))
    np.add.at(cells, owner[sunny], points[sunny].sum(2))
    total = cells.sum(1)
    for step in PALER:
        part = cells[:, middles(LIGHTS) - exposure > step].sum(1)
        out.append(np.where(total > FEWEST, part / np.maximum(total, 1), np.nan))
    red = np.log(np.maximum(side["red"], 2e-3) / np.maximum(side["blue"], 2e-3))
    weight = side["kept"] * sunny
    out.append(np.bincount(owner, weight * red, count)
               / np.maximum(np.bincount(owner, weight, count), 1e-9))
    wall = side["side"] < SIDES
    seen, leaves = (np.bincount(owner[wall], side[f][wall], count) for f in ("seen", "leaves"))
    return np.column_stack([*out, leaves / np.maximum(seen, 1)])


def describe(service):
    """Each building's plan, and what its sunny and its shaded walls are like."""
    side, points, plans, owner = load(service)
    on, halfway, light = light_on(side, plans, owner)
    wall = side["side"] < SIDES
    on = np.where(wall, on, 0)
    clear = wall & (side["kept"] > 0.25 * side["count"])
    sunny = on > halfway
    # How bright this suburb's photos are.
    exposure = np.median(np.log(side["p75"][clear & sunny & (side["kept"] > 60)]))
    weight = np.minimum(1, 1200 / np.maximum(side["kept"], 1))
    seen = np.bincount(owner[sunny], side["seen"][sunny], len(plans))
    leaves = np.bincount(owner[sunny], side["leaves"][sunny], len(plans))
    columns = []
    for own in (clear & sunny, clear & ~sunny):
        cells = np.zeros((len(plans), *points.shape[1:]))
        np.add.at(cells, owner[own], points[own] * weight[own, None, None])
        total = cells.sum((1, 2))
        kept = np.bincount(owner[own], (weight * side["kept"])[own], len(plans))
        lit = np.bincount(owner[own], (weight * side["kept"] * on)[own], len(plans))
        part = np.c_[
            shares(cells.sum(2), middles(LIGHTS), (0.25, 0.5, 0.75, 0.9)) - exposure,
            shares(cells.sum(1), middles(BLUES), (0.3, 0.7)),
            lit / np.maximum(kept, 1e-9),
            cells[:, BRIGHT:, :WARM].sum((1, 2)) / np.maximum(total, 1)]
        part[total < FEWEST] = np.nan
        columns += [part, np.log1p(total)]
    columns.append(palest(side, points, owner, len(plans), on, clear, clear & sunny, exposure))
    columns.append(redness(side, owner, len(plans), on, exposure))
    view = (np.digitize(np.expm1(columns[1]), SUNLIT) * (len(LEAFY) + 1)
            + np.digitize(leaves / np.maximum(seen, 1), LEAFY))
    return plans, np.column_stack(columns), light, view


class Grader:
    def __init__(self, x, y):
        self.middle = np.nanmedian(x, 0)
        weight = np.ones(len(y))
        for grade, more in reversed(RARE):
            weight[y <= grade] = more
        self.models = [
            make_pipeline(StandardScaler(), RidgeCV(np.logspace(-1, 3, 9))),
            make_pipeline(StandardScaler(), SVR(C=3, epsilon=0.3, gamma=0.03)),
            ExtraTreesRegressor(500, min_samples_leaf=3, max_features=0.5, random_state=0)]
        for model in self.models:
            name = model.steps[-1][0] + "__sample_weight" if hasattr(
                model, "steps") else "sample_weight"
            model.fit(self.whole(x), y, **{name: weight})

    def whole(self, x):
        gone = np.isnan(x)
        return np.c_[np.where(gone, self.middle, x), gone[:, 0], gone[:, 9]]

    def __call__(self, x):
        return np.mean([model.predict(self.whole(x)) for model in self.models], 0)


def graded():
    """The houses graded by eye: descriptions, grades, suburbs, plans, and which
    were drawn at random."""
    x, y, suburb, where, drawn = [], [], [], [], []
    for kind, suburbs in json.loads(GRADES.read_text()).items():
        for service, houses in suburbs.items():
            plans, described, *_ = describe(service)
            houses = np.array(houses)
            gap, at = cKDTree(plans).query(houses[:, :4])
            assert gap.max() < MATCH, f"{service} has lost a graded house"
            x.append(described[at])
            y.append(houses[:, 4])
            where.append(houses[:, :4])
            suburb += [service] * len(houses)
            drawn += [kind == "drawn"] * len(houses)
    return (np.vstack(x), np.concatenate(y), np.array(suburb), np.vstack(where),
            np.array(drawn))


def check(x, y, suburb, drawn):
    guess = np.zeros(len(y))
    for held in np.unique(suburb):
        own = suburb == held
        guess[own] = Grader(x[~own], y[~own])(x[own])
        if (own & drawn).sum() > 2:
            r = np.corrcoef(guess[own & drawn], y[own & drawn])[0, 1]
            print(f"{held}: {(own & drawn).sum()} houses, r {r:.2f}")
    dark, pale = (guess[drawn & some] for some in (y < 5.5, y >= 7))
    print(f"all: r {np.corrcoef(guess[drawn], y[drawn])[0, 1]:.2f},",
          f"off by {abs(guess - y)[drawn].mean():.2f},",
          f"dark under pale {(dark[:, None] < pale).mean():.1%} of the time")
    # As they'd come out, spread again.
    given = no_darker(np.interp(guess, np.sort(guess[drawn]), np.sort(y[drawn])), guess)
    for name, own in (("black", y <= 2.5), ("nearly black", (y > 2.5) & (y <= 3.5)),
                      ("brown or brick", (y >= 4) & (y <= 5.5)), ("pale", y >= 7)):
        print(f"{name}: {own.sum()}, {y[own].mean():.1f} by eye, called {given[own].mean():.1f},",
              f"{np.mean(given[own] >= 5.5):.0%} of them 5.5 or paler")


def no_darker(given, guess):
    return np.maximum(given, np.interp(guess, *DARKEST))


def between(y):
    """Grades given to the half, spread evenly over what each stands for."""
    y = np.sort(y)
    first, last = np.searchsorted(y, y, "left"), np.searchsorted(y, y, "right")
    return y + ((np.arange(len(y)) - first + 0.5) / (last - first) - 0.5) / 2


def main():
    x, y, suburb, where, drawn = graded()
    if sys.argv[1:] == ["check"]:
        return check(x, y, suburb, drawn)
    grade = Grader(x, y)

    buildings = [b for b in read_dump(DUMP) if b[0][0] == "w"]
    plans = np.array([[e + c[:, :, 0].min(), n + c[:, :, 1].min(),
                       e + c[:, :, 0].max(), n + c[:, :, 1].max()]
                      for _, e, n, _, c in buildings])
    tree = cKDTree(plans)
    best = {}
    for file in sorted(FACES.glob("*.npz")):
        if file.name.endswith(".partial.npz"):
            continue
        service = file.stem
        own, described, light, view = describe(service)
        ok = ~np.isnan(described[:, 0]) | ~np.isnan(described[:, 9])
        gap, at = tree.query(own[ok], distance_upper_bound=MATCH)
        for g, k, *house in zip(gap, at, grade(described[ok]), view[ok]):
            # A house on the edge of two suburbs is in both.
            if np.isfinite(g) and (k not in best or g < best[k][0]):
                best[k] = (g, *house)
        print(f"{service}: {ok.sum()} of {len(own)} buildings, sun from",
              f"{np.argmax(light) * 360 // SIDES}°, {len(best)} so far", flush=True)

    found = np.array(list(best))
    guess = np.array([value for _, value, _ in best.values()])
    views = np.array([view for *_, view in best.values()])
    # Back to the graded houses' own spread, each kept at its place in it.
    place = np.zeros(len(guess))
    for view in np.unique(views):
        own = views == view
        place[own] = (np.argsort(np.argsort(guess[own])) + 0.5) / own.sum()
    given = np.quantile(between(y[drawn]), place)
    given = no_darker(given, guess)
    gap, at = tree.query(where, distance_upper_bound=MATCH)
    by_eye = dict(zip(at[np.isfinite(gap)], y[np.isfinite(gap)]))
    given = np.array([by_eye.get(k, g) for k, g in zip(found, given)])
    level = (given - BLACK) / (WHITE - BLACK) * (LEVELS - 1)
    level = np.round(level).astype(int).clip(0, LEVELS - 1)
    print(f"{len(found)} of {len(buildings)} council models graded;",
          "grades at 5, 25, 50, 75, 95%:", np.quantile(given, [0.05, 0.25, 0.5, 0.75, 0.95]).round(1))
    OUT.write_text(json.dumps({
        "levels": LEVELS,
        "spread": np.quantile(level, (np.arange(256) + 0.5) / 256, method="nearest").tolist(),
        "tones": {key_of(buildings[k]): int(v) for k, v in zip(found, level)}}))
    print(f"written {OUT}")


if __name__ == "__main__":
    main()

"""Find windows, doors, garages and verandahs in photographs of house walls.

  PYTHONPATH=.cache/facades/seg-packages .cache/facades/venv/bin/python \
      scripts/buildings/fronts/finder.py train

About 20 minutes on an M1. `train 0 3` does only those wedges, and `grade`
marks what's there again.

Learns from labels.json, a hand reading of the Newtown block's street fronts.
Five networks each hold out one wedge of the block. What they find in the
wedge they never saw sets the thresholds and is the score printed. All five
vote on other blocks (find.py). Weights and scores go to .cache/fronts.
"""
import json
import pickle
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import torch
from scipy import ndimage
from torch import nn
from torch.nn import functional as F

HERE = Path(__file__).resolve().parent
WORK = HERE.parents[2] / ".cache" / "fronts"
WEIGHTS = WORK / "finder.pt"
SCORES = WORK / "finder.json"
# https://download.pytorch.org/models/resnet18-f37072fd.pth
EYES = WORK / "resnet18.pth"
PPM = 12
KINDS = "wdgv"
FOLDS = 5
STEPS = 1000
BATCH = 12
INPUTS = 9
JOINED = 0.45  # Verandahs less sure than this are left out.


def shots_of(block):
    return pickle.loads((WORK / block / "shots.pkl").read_bytes())


def name_of(wall):
    return (wall["tile"], *wall["corners"])


def street_facing(shot):
    h, w = shot["rgb"].shape[:2]
    return (shot["street"] < 26 and shot["clear"] > shot["street"] - 1
            and min(h, w) >= 26)


def to_pixels(item, shot):
    """An opening in metres as left, top, right, bottom on its photo."""
    return [item["left"] * PPM, (shot["top"] - item["head"]) * PPM,
            item["right"] * PPM, (shot["top"] - item["sill"]) * PPM]


def layers(shot):
    """What the network sees, channels first, about -1 to 1."""
    h, w = shot["rgb"].shape[:2]
    y, x = np.mgrid[:h, :w].astype("f4") / PPM
    rest = [shot["known"] * 2 - 1, shot["leaves"] * 2 - 1,
            np.minimum((h / PPM - y) / 3, 3) - 1, np.minimum(y / 3, 3) - 1,
            np.minimum(x, 4) / 2 - 1, np.minimum(w / PPM - x, 4) / 2 - 1]
    rgb = np.moveaxis(shot["rgb"].astype("f4") / 127.5 - 1, 2, 0)
    return np.concatenate([rgb, np.array(rest, "f4")])


def block(inputs, channels):
    return nn.Sequential(
        nn.Conv2d(inputs, channels, 3, padding=1, bias=False),
        nn.GroupNorm(8, channels), nn.SiLU(),
        nn.Conv2d(channels, channels, 3, padding=1, bias=False),
        nn.GroupNorm(8, channels), nn.SiLU())


class Two(nn.Module):
    """A ResNet basic block, named as torchvision's weights are."""

    def __init__(self, inputs, channels, stride=1):
        super().__init__()
        self.conv1 = nn.Conv2d(inputs, channels, 3, stride, 1, bias=False)
        self.bn1 = nn.BatchNorm2d(channels)
        self.conv2 = nn.Conv2d(channels, channels, 3, 1, 1, bias=False)
        self.bn2 = nn.BatchNorm2d(channels)
        self.downsample = nn.Sequential(
            nn.Conv2d(inputs, channels, 1, stride, bias=False),
            nn.BatchNorm2d(channels)) if stride > 1 else None

    def forward(self, x):
        y = self.bn2(self.conv2(F.relu(self.bn1(self.conv1(x)))))
        return F.relu(y + (self.downsample(x) if self.downsample else x))


class Finder(nn.Module):
    """For each kind and pixel: is this the middle of one, and how far to its
    left, top, right and bottom. Sees with the first three stages of a
    ResNet-18 that learnt on ImageNet: a few hundred walls are too few to
    learn what an edge is as well."""

    def __init__(self):
        super().__init__()
        self.conv1 = nn.Conv2d(3, 64, 7, 2, 3, bias=False)
        self.bn1 = nn.BatchNorm2d(64)
        self.layer1 = nn.Sequential(Two(64, 64), Two(64, 64))
        self.layer2 = nn.Sequential(Two(64, 128, 2), Two(128, 128))
        self.layer3 = nn.Sequential(Two(128, 256, 2), Two(256, 256))
        self.up2 = block(256 + 128, 96)
        self.up1 = block(96 + 64, 64)
        self.up0 = block(64 + 64 + INPUTS, 48)
        self.drop = nn.Dropout2d(0.2)
        self.core = nn.Conv2d(48, len(KINDS), 1)
        self.reach = nn.Conv2d(48, len(KINDS) * 4, 1)
        nn.init.constant_(self.core.bias, -4.0)
        nn.init.zeros_(self.reach.weight)
        self.register_buffer("mean", torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1))
        self.register_buffer("spread", torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1))

    def seen(self):
        return [self.conv1, self.bn1, self.layer1, self.layer2, self.layer3]

    def train(self, mode=True):
        super().train(mode)
        for m in self.modules():  # Too few walls a batch to go by.
            if isinstance(m, nn.BatchNorm2d):
                m.eval()
        return self

    def forward(self, x):
        rgb = ((x[:, :3] + 1) / 2 - self.mean) / self.spread
        # Twice the size, so windows are as big as what it learnt on.
        rgb = F.interpolate(rgb, scale_factor=2, mode="bilinear", align_corners=False)
        a = F.relu(self.bn1(self.conv1(rgb)))
        b = self.layer1(F.max_pool2d(a, 3, 2, 1))
        c = self.layer2(b)
        d = self.drop(self.layer3(c))

        def up(y):
            return F.interpolate(y, scale_factor=2, mode="bilinear", align_corners=False)

        y = self.up2(torch.cat((up(d), c), 1))
        y = self.up1(torch.cat((up(y), b), 1))
        y = self.up0(torch.cat((up(y), a, x), 1))
        n, _, h, w = y.shape
        reach = self.reach(y).view(n, len(KINDS), 4, h, w)
        return self.core(y), reach.clamp(-4, 4).exp() * 8


def augment(rng, x, boxes):
    """Another photo of the same wall: mirrored, resized, relit, planted."""
    u = rng.uniform
    c, h, w = x.shape
    if rng.random() < 0.5:
        x = x[:, :, ::-1].copy()
        x[[7, 8]] = x[[8, 7]]
        boxes = [(k, w - r, t, w - a, b) for k, a, t, r, b in boxes]
    sx, sy = np.exp(u(-0.2, 0.2)), np.exp(u(-0.15, 0.15))
    size = max(16, round(h * sy)), max(16, round(w * sx))
    x = F.interpolate(torch.from_numpy(x[None]), size=size, mode="bilinear",
                      align_corners=False)[0].numpy()
    sy, sx = size[0] / h, size[1] / w
    boxes = [(k, a * sx, t * sy, r * sx, b * sy) for k, a, t, r, b in boxes]
    h, w = size
    rgb = (x[:3] + 1) / 2
    if rng.random() < 0.35:
        rgb = np.repeat(rgb.mean(0, keepdims=True), 3, 0)
    else:
        rgb = rgb * u(0.85, 1.15, (3, 1, 1))
    rgb = np.clip(rgb, 0, 1) ** np.exp(u(-0.45, 0.45)) * u(0.75, 1.25)
    if rng.random() < 0.35:  # The edge of a shadow.
        yy, xx = np.mgrid[:h, :w]
        angle = u(0, 2 * np.pi)
        side = ((xx - u(0, w)) * np.cos(angle) + (yy - u(0, h)) * np.sin(angle)) > 0
        rgb = rgb * np.where(side, u(0.45, 0.9), 1)
    if rng.random() < 0.3:
        rgb = ndimage.gaussian_filter(rgb, (0, *[u(0.3, 0.9)] * 2))
    rgb = rgb + rng.normal(0, u(0.005, 0.05), rgb.shape)
    if rng.random() < 0.25:  # A bush.
        bw, bh = int(u(8, 40)), int(u(8, 30))
        a = int(u(0, max(1, w - bw)))
        spot = np.s_[max(0, h - bh):, a:a + bw]
        shape = rgb[(slice(None), *spot)].shape
        rgb[(slice(None), *spot)] = (np.array([0.2, 0.27, 0.14])[:, None, None]
                                     * u(0.5, 1.6) + rng.normal(0, 0.08, shape))
        x[4][spot] = 1
        boxes = [b for b in boxes if b[0] in "gv" or not (
            b[1] < a + bw and b[3] > a and b[4] > h - bh
            and (min(b[3], a + bw) - max(b[1], a)) * (b[4] - max(b[2], h - bh))
            > 0.5 * (b[3] - b[1]) * (b[4] - b[2]))]
    x[:3] = np.clip(rgb, 0, 1) * 2 - 1
    return x, boxes


def targets(boxes, h, w):
    """Where the middles are, 1, not, 0, or can't say, -1, and their edges."""
    core = np.zeros((len(KINDS), h, w), "f4")
    reach = np.zeros((len(KINDS), 4, h, w), "f4")
    y, x = np.mgrid[:h, :w] + 0.5
    for kind, l, t, r, b in boxes:
        k = KINDS.index(kind)
        whole = (x > l) & (x < r) & (y > t) & (y < b)
        mx, my = (r - l) * 0.22, (b - t) * 0.22
        middle = (x > l + mx) & (x < r - mx) & (y > t + my) & (y < b - my)
        core[k][whole & (core[k] != 1)] = -1
        core[k][middle] = 1
        for i, d in enumerate((x - l, y - t, r - x, b - y)):
            reach[k, i][middle] = d[middle]
    return core, reach


def collate(samples):
    h = -(-max(s[0].shape[1] for s in samples) // 16) * 16
    w = -(-max(s[0].shape[2] for s in samples) // 16) * 16
    n, k = len(samples), len(KINDS)
    x = np.full((n, INPUTS, h, w), -1, "f4")
    core = np.full((n, k, h, w), -1, "f4")
    reach = np.zeros((n, k, 4, h, w), "f4")
    for i, (pixels, boxes, sure) in enumerate(samples):
        _, sh, sw = pixels.shape
        x[i, :, :sh, :sw] = pixels
        c, d = targets(boxes, sh, sw)
        if not sure:  # A wall only part read: no telling what isn't there.
            c[c == 0] = -1
        core[i, :, :sh, :sw], reach[i, :, :, :sh, :sw] = c, d
    return [torch.from_numpy(a) for a in (x, core, reach)]


def loss_of(core, reach, want, edges):
    known, on = want >= 0, want == 1
    p = core.sigmoid()
    miss = F.binary_cross_entropy_with_logits(core, want.clamp(min=0), reduction="none")
    # Every opening counts alike, whatever its size: by its own middle's area.
    area = (edges[:, :, 0] + edges[:, :, 2]) * (edges[:, :, 1] + edges[:, :, 3])
    each = on / (area * 0.56 ** 2).clamp(min=4)
    count = each.sum().clamp(min=4)
    find = (miss * (1 - p) ** 2 * each).sum() * 2
    spare = (miss * p ** 2 * (known & ~on)).sum() / 60
    a, b = reach, edges
    over = (torch.minimum(a[:, :, 0], b[:, :, 0]) + torch.minimum(a[:, :, 2], b[:, :, 2])) * (
        torch.minimum(a[:, :, 1], b[:, :, 1]) + torch.minimum(a[:, :, 3], b[:, :, 3]))
    mine = (a[:, :, 0] + a[:, :, 2]) * (a[:, :, 1] + a[:, :, 3])
    iou = over / (mine + area - over).clamp(min=1e-3)
    off = (a.log() - b.clamp(min=0.5).log()).abs().sum(2)
    return (find + spare + ((1 - iou + 0.2 * off) * each).sum()) / count


def device():
    return "mps" if torch.backends.mps.is_available() else "cpu"


def fit(samples, seed, steps=STEPS, log=print):
    rng = np.random.default_rng(seed)
    torch.manual_seed(seed)
    dev = device()
    net = Finder()
    net.load_state_dict(torch.load(EYES, weights_only=True), strict=False)
    net.to(dev).train()
    eyes = [p for m in net.seen() for p in m.parameters()]
    rest = [p for p in net.parameters() if all(p is not q for q in eyes)]
    optim = torch.optim.AdamW([dict(params=eyes), dict(params=rest)], weight_decay=0.05)
    plan = torch.optim.lr_scheduler.OneCycleLR(optim, [2e-4, 2e-3], total_steps=steps,
                                               pct_start=0.15)
    # Half the picks are walls with one of the rarer things on.
    # Batches are of walls about as wide as each other, to pad them less.
    rare = [i for i, s in enumerate(samples) if any(b[0] in "dgv" for b in s[1])]
    wide = [s[0].shape[2] for s in samples]
    pools = [sorted(p, key=lambda i: wide[i]) for p in (rare, range(len(samples)))]

    def batch(seed):
        own = np.random.default_rng(seed)
        at, ids = own.random(), []
        for _ in range(BATCH):
            pick = pools[own.random() >= 0.4]
            place = np.clip(at + own.uniform(-0.12, 0.12), 0, 0.9999)
            ids.append(pick[int(place * len(pick))])
        return collate([(*augment(own, *samples[i][:2]), samples[i][2]) for i in ids])

    started, total = time.time(), 0.0
    with ThreadPoolExecutor(3) as pool:
        seeds = rng.integers(1 << 40, size=steps)
        ahead = [pool.submit(batch, s) for s in seeds[:6]]
        for step in range(steps):
            if step + 6 < steps:
                ahead.append(pool.submit(batch, seeds[step + 6]))
            x, core, reach = (a.to(dev) for a in ahead.pop(0).result())
            error = loss_of(*net(x), core, reach)
            optim.zero_grad()
            error.backward()
            nn.utils.clip_grad_norm_(net.parameters(), 2.0)
            optim.step()
            plan.step()
            total += error.detach()
            if step % 100 == 99:
                log(f"  {step + 1} steps, loss {total.item() / 100:.2f}, "
                    f"{time.time() - started:.0f} s", flush=True)
                total = 0.0
    return net.eval()


@torch.inference_mode()
def look(nets, *shots):
    """The networks' joint view of photos, both ways round: a core and reach
    for each. All have to come to the same whole number of 16 pixels."""
    dev = next(nets[0].parameters()).device
    sizes = [shot["rgb"].shape[:2] for shot in shots]
    across, down = -(-sizes[0][1] // 16) * 16, -(-sizes[0][0] // 16) * 16
    padded = np.full((2 * len(shots), INPUTS, down, across), -1, "f4")
    for i, (shot, (h, w)) in enumerate(zip(shots, sizes)):
        x = layers(shot)
        padded[2 * i, :, :h, :w] = x
        padded[2 * i + 1, :, :h, :w] = x[[0, 1, 2, 3, 4, 5, 6, 8, 7]][:, :, ::-1]
    x = torch.from_numpy(padded).to(dev)
    core = reach = 0
    for net in nets:
        c, r = net(x)
        core, reach = core + c.sigmoid() / len(nets), reach + r / len(nets)
    core, reach = core.cpu().numpy(), reach.cpu().numpy()
    out = []
    for i, (h, w) in enumerate(sizes):
        c, r = core[2 * i:2 * i + 2, :, :h, :w], reach[2 * i:2 * i + 2, :, :, :h, :w]
        out.append(((c[0] + c[1, :, :, ::-1]) / 2,
                    (r[0] + r[1][:, [2, 1, 0, 3], :, ::-1]) / 2))
    return out


def batches(shots, most=160):
    """The numbers of the photos that can be looked at together: of a size,
    and no more than `most` times 1,000 pixels."""
    sizes = {}
    for i, shot in enumerate(shots):
        h, w = shot["rgb"].shape[:2]
        sizes.setdefault((-(-h // 16), -(-w // 16)), []).append(i)
    for (h, w), own in sizes.items():
        n = max(1, most * 1000 // (h * w * 256))
        yield from (own[i:i + n] for i in range(0, len(own), n))


def overlap(a, b):
    w = min(a[2], b[2]) - max(a[0], b[0])
    h = min(a[3], b[3]) - max(a[1], b[1])
    if w <= 0 or h <= 0:
        return 0.0
    return w * h / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - w * h)


def boxes_in(core, reach, least=0.1):
    """Every opening seen, best first: score, kind, left, top, right, bottom."""
    _, h, w = core.shape
    out = []
    for k, kind in enumerate(KINDS):
        ys, xs = np.nonzero(core[k] > least)
        score = core[k][ys, xs]
        order = np.argsort(-score)[:1500]
        ys, xs, score = ys[order], xs[order], score[order]
        l, t, r, b = reach[k][:, ys, xs]
        edges = np.stack([np.maximum(xs + 0.5 - l, 0), np.maximum(ys + 0.5 - t, 0),
                          np.minimum(xs + 0.5 + r, w), np.minimum(ys + 0.5 + b, h)], 1)
        left = np.ones(len(edges), bool)
        while left.any():
            i = int(np.argmax(left))
            like = np.array([left[j] and overlap(edges[i], edges[j]) > 0.35
                             for j in range(len(edges))])
            like[i] = True
            close = like & (score > 0.6 * score[i])
            box = np.average(edges[close], axis=0, weights=score[close])
            out.append((float(score[i]), kind, *map(float, box)))
            left &= ~like
    # A door isn't a window as well, nor a garage a verandah.
    out.sort(key=lambda o: -o[0])
    kept = []
    for o in out:
        rivals = "wd" if o[1] in "wd" else "gv"
        if all(overlap(o[2:], q[2:]) < 0.3 for q in kept if q[1] in rivals):
            kept.append(o)
    return kept


def join(found):
    """A long verandah is seen a stretch at a time: put the stretches together."""
    out = []
    for o in sorted(found, key=lambda o: o[2]):
        score, kind, l, t, r, b = o
        last = next((q for q in reversed(out) if q[1] == "v"), None)
        if (kind == "v" and last and l < last[4] - 0.15 * min(r - l, last[4] - last[2])
                and min(b, last[5]) - max(t, last[3]) > 0.6 * (b - t)):
            out[out.index(last)] = (max(score, last[0]), "v", last[2], min(t, last[3]),
                                    max(r, last[4]), max(b, last[5]))
        else:
            out.append(tuple(o))
    return sorted(out, key=lambda o: -o[0])


def grade(found, truth, least=0.5):
    """Pairs what was found with what's there: (kind, score, right) and misses."""
    marks, missed = [], []
    left = list(truth)
    for score, kind, *box in found:
        best = max((q for q in left if q[0] == kind),
                   key=lambda q: overlap(box, q[1:]), default=None)
        good = best is not None and overlap(box, best[1:]) >= least
        if good:
            left.remove(best)
        marks.append((kind, score, good))
    missed += [q[0] for q in left]
    return marks, missed


def table(marks, truths, cuts=None):
    """Precision and recall for each kind, at the cut that balances them."""
    out = {}
    for kind in KINDS:
        own = sorted(((s, g) for k, s, g in marks if k == kind), reverse=True)
        n = truths[kind]
        best = (0.0, 1.0, 0.0, 0.0)
        right = 0
        for i, (score, good) in enumerate(own, 1):
            right += good
            f = 2 * right / (i + n)
            if (cuts is None and f > best[0]) or (cuts and score >= cuts[kind]):
                best = (f, score, right / i, right / max(n, 1))
        out[kind] = dict(zip(("f1", "cut", "precision", "recall"),
                             (round(v, 3) for v in best)), n=n)
    return out


def labelled(file="labels.json", block="newtown"):
    shots = {name_of(s): s for s in shots_of(block)}
    out = []
    for wall in json.loads((HERE / file).read_text()):
        shot = shots[name_of(wall)]
        boxes = [(i["kind"], *to_pixels(i, shot)) for i in wall["items"]]
        out.append((shot, boxes))
    return out


def wedge(shot, centre):
    x, z = shot["at"]
    return int((np.arctan2(z - centre[1], x - centre[0]) / (2 * np.pi) + 0.5)
               * FOLDS) % FOLDS


def main():
    data = labelled()
    walls = {name_of(w): w for w in json.loads(
        (WORK / "newtown" / "walls.json").read_text())["walls"]}
    for shot, _ in data:
        t = walls[name_of(shot)]["triangles"][0]
        shot["at"] = (t[0][0] + t[2][0]) / 2, (t[0][2] + t[2][2]) / 2
    centre = np.median([s["at"] for s, _ in data], axis=0)
    folds = [wedge(s, centre) for s, _ in data]
    samples = [(layers(s), b, True) for s, b in data]
    only = [int(a) for a in sys.argv[2:]] or range(FOLDS)
    if sys.argv[1] == "grade":
        only = []
    states = {}
    for fold in only:
        print("wedge", fold, folds.count(fold), "walls held out", flush=True)
        net = fit([s for s, f in zip(samples, folds) if f != fold], fold)
        states[fold] = {k: v.cpu() for k, v in net.state_dict().items()}
        found = {i: boxes_in(*look([net], data[i][0])[0])
                 for i, f in enumerate(folds) if f == fold}
        torch.save(states[fold], WORK / f"finder-{fold}.pt")
        (WORK / f"found-{fold}.json").write_text(json.dumps(found))
    finish(data)


def finish(data):
    files = [WORK / f"finder-{f}.pt" for f in range(FOLDS)]
    if not all(f.exists() for f in files):
        return
    torch.save([torch.load(f, weights_only=True) for f in files], WEIGHTS)
    marks, truths = [], dict.fromkeys(KINDS, 0)
    for fold in range(FOLDS):
        for i, found in json.loads((WORK / f"found-{fold}.json").read_text()).items():
            boxes = data[int(i)][1]
            # Joined from what's fairly sure, or everything runs together. A
            # row of sashes read as one window is as good: hence the 0.3.
            marks += grade(join([o for o in found if o[1] != "v" or o[0] > JOINED]), boxes, 0.3)[0]
            for b in boxes:
                truths[b[0]] += 1
    scores = table(marks, truths)
    SCORES.write_text(json.dumps(scores, indent=2))
    for kind, row in scores.items():
        print(kind, row)


if __name__ == "__main__":
    main()

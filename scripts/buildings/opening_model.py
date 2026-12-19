"""Train a small offline segmentation model at the scale of WCC's wall imagery."""
import argparse
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter
import torch
from torch import nn
from torch.nn import functional as F

from facade_sources import CACHE

WEIGHTS = CACHE / "openings.pt"


def block(inputs, channels):
    return nn.Sequential(
        nn.Conv2d(inputs, channels, 3, padding=1, bias=False), nn.BatchNorm2d(channels), nn.ReLU(),
        nn.Conv2d(channels, channels, 3, padding=1, bias=False), nn.BatchNorm2d(channels), nn.ReLU(),
    )


class Openings(nn.Module):
    def __init__(self):
        super().__init__()
        self.a = block(1, 12)
        self.b = block(12, 24)
        self.c = block(24, 48)
        self.d = block(72, 24)
        self.e = block(36, 12)
        self.output = nn.Conv2d(12, 3, 1)

    def forward(self, pixels):
        a = self.a(pixels)
        b = self.b(F.max_pool2d(a, 2))
        c = self.c(F.max_pool2d(b, 2))
        d = self.d(torch.cat((b, F.interpolate(c, scale_factor=2)), 1))
        return self.output(self.e(torch.cat((a, F.interpolate(d, scale_factor=2)), 1)))


def example(rng):
    """Randomise lighting, frames, panes, obstructions and sampling blur independently."""
    rand, uniform = rng.integers, rng.uniform
    h, w = 72, 128
    wall = uniform(.34, 1)
    img = np.full((h, w), wall)
    target = np.zeros((h, w), np.int64)
    img[::rand(2, 6)] *= uniform(.87, 1)
    top, bottom = rand(0, 14), rand(58, h)
    img[:top] = uniform(.08, .85)
    img[bottom:] = uniform(.06, .55)
    for _ in range(rand(5)):
        x, y = rand(w), rand(h)
        img[:, x:x + rand(1, 6)] *= uniform(.3, 1.2)
        img[y:y + rand(1, 4)] *= uniform(.4, 1.2)
    floors = 2 if bottom - top > 55 else 1
    for row in range(floors):
        y = bottom - row * 30 - rand(23, 28)
        height, width = rand(9, 22), rand(8, 31)
        frame = min(1., wall + uniform(-.1, .32))
        door_at = rand(6) if row == 0 else -1
        x = rand(1, 23)
        for i in range(8):
            door = i == door_at
            a, b = (rand(9, 15), bottom - y) if door else (width, height)
            if x + a >= w:
                break
            if rand(8):
                Y, X = y + b, x + a
                img[y-1:Y+1, x-1:X+1] = frame
                img[Y+1:Y+3, x:X] *= uniform(.4, 1.)
                light = wall * uniform(.08, .79)
                img[y:Y, x:X] = light
                split = rand(2, b-1)
                img[y+split:Y, x:X] *= uniform(.45, 1.8)
                if not door or rand(2):
                    if rand(4):
                        img[y+split:y+split+rand(1, 3), x:X] = frame
                    for j in range(x + rand(4, 12), X-2, rand(5, 12)):
                        img[y:Y, j:j+rand(1, 3)] = frame
                target[y:Y, x:X] = 2 if door else 1
            x += a + rand(3, 21)
    yy, xx = np.ogrid[:h, :w]
    for _ in range(rand(4)):
        img[yy + xx * uniform(-.9, .9) < rand(-5, h+10)] *= uniform(.28, 1)
    for _ in range(rand(5)):
        x, y = rand(w), rand(h)
        end = x + rand(2, 45)
        img[y:, x:end] = uniform(.02, .86)
        target[y:, x:end] = 0
    img = gaussian_filter(img + rng.normal(0, uniform(.01, .11), img.shape), uniform(.42, 1.36))
    img += rng.normal(0, uniform(.005, .042), img.shape)
    return np.clip(img, 0, 1), target


def device():
    return "mps" if torch.backends.mps.is_available() else "cuda" if torch.cuda.is_available() else "cpu"


def train(path: Path, count=3072, epochs=12):
    rng = np.random.default_rng(42)
    torch.manual_seed(42)
    dev = device()
    model = Openings().to(dev)
    optim = torch.optim.AdamW(model.parameters(), lr=.003)
    loss = nn.CrossEntropyLoss(weight=torch.tensor([1., 2., 4.], device=dev))
    print("Generating", count, "training patches for", dev)
    pixels, masks = zip(*(example(rng) for _ in range(count)))
    inputs = torch.tensor(np.array(pixels, dtype='f4')[:, None] * 2 - 1)
    targets = torch.tensor(np.array(masks))
    for epoch in range(epochs):
        if epoch == epochs - 3:
            optim.param_groups[0]["lr"] = .0006
        total = 0
        for ids in torch.randperm(count).split(32):
            pred = model(inputs[ids].to(dev))
            error = loss(pred, targets[ids].to(dev))
            optim.zero_grad()
            error.backward()
            optim.step()
            total += error.detach()
        print(epoch + 1, total.item() * 32 / count)
        torch.save(model.state_dict(), path)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--epochs", type=int, default=12)
    CACHE.mkdir(parents=True, exist_ok=True)
    train(WEIGHTS, epochs=parser.parse_args().epochs)

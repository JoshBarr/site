import numpy as np
import shapely as g
from model import CACHE, Heights, tiles, triangulate


def run():
    output = CACHE / "mesh"
    output.mkdir(exist_ok=True)
    network = g.from_wkb((CACHE / "seal.wkb").read_bytes()).segmentize(4)
    model = Heights()
    print("junctions", model.junctions.n, flush=True)
    names = []
    total = 0
    for i, j, part in tiles(network):
        names.append(f"{i}_{j}.npz")
        p, faces = triangulate(part)
        z = model(p)
        total += len(faces)
        np.savez(output / f"{i}_{j}.npz", xyz=np.c_[p, z], faces=faces, finish=model.finish(p))
        print(i, j, len(p), len(faces), total, flush=True)
    (CACHE / "tiles.txt").write_text("\n".join(sorted(names)))


if __name__ == "__main__":
    run()

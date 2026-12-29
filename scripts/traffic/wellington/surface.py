import lanes
import numpy as np
import shapely as g
from lanes import LANE
from model import CACHE, STREETS, Heights, tiles, triangulate

# Off a painted road's lanes there's a shoulder, parking or a median this wide,
# m, where the council's centreline doesn't say where the wheels go.
VERGE = 8


def run():
    output = CACHE / "mesh"
    output.mkdir(exist_ok=True)
    network = g.from_wkb((CACHE / "seal.wkb").read_bytes())
    roads = lanes.runs(STREETS, network, CACHE)
    print("roads painted", len(roads), "lengths", flush=True)
    tree = g.STRtree([road.shape for road in roads])
    network = network.segmentize(4)
    model = Heights()
    print("junctions", model.junctions.n, flush=True)
    names = []
    total = 0
    for i, j, part in tiles(network):
        names.append(f"{i}_{j}.npz")
        p, faces, owner = triangulate(*lanes.pieces(part, tree, roads))
        z = model(p)
        total += len(faces)
        lane, level = lanes.mark(p, owner, roads)
        wear = model.wear(p)
        beside = np.unique(
            tree.query(g.points(p), predicate="dwithin", distance=VERGE)[0]
        )
        wear[beside, 1] = 0
        # In a road its wheel tracks are its lanes'.
        wear[owner >= 0, 0] = ((lane[:, 0] - lane[:, 2] / 2) * LANE)[owner >= 0]
        np.savez(
            output / f"{i}_{j}.npz",
            xyz=np.c_[p, z],
            faces=faces,
            wear=wear,
            owner=owner,
            lane=lane,
            level=level,
        )
        print(i, j, len(p), len(faces), total, flush=True)
    (CACHE / "tiles.txt").write_text("\n".join(sorted(names)))


if __name__ == "__main__":
    run()

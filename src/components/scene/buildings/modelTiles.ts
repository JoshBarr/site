import {
  Box3,
  type BufferAttribute,
  Frustum,
  Group,
  Vector3,
} from "three/webgpu";
import { arrivals } from "../arrivals";
import type { PackedMesh } from "../assets/packed";
import {
  MID_SHADOW_LAYER,
  NEAR_SHADOW_LAYER,
  REFLECTION_LAYER,
} from "../environment";
import {
  type IndexedPiece,
  IndexedPool,
  type IndexedView,
  type Stretch,
} from "../indexedPool";
import type { TileStorage } from "../world/memory";
import { Demand, Layer } from "../world/residency";
import type { ModelData } from "./decode";
import {
  type ModelMaterials,
  modelStandIns,
  PANE_LAYOUT,
  panes,
  SOLID_LAYOUT,
  solidParts,
} from "./modelMaterials";
import {
  type Count,
  type ModelPart,
  PANES,
  ROOMS,
  SHELL,
  willDo,
} from "./models";

// The buildings modelled by hand in the city's tiles (./models.ts). A tile's
// come and go with the rest of it (./tiles.ts), and are drawn in whichever
// views it is: all in shared buffers, one object a pass for what's solid and
// one for the panes (../indexedPool.ts).
//
// Each building's drawn by how far off it is itself. From close to that's
// everything, with the rooms behind its panes once it's near enough to see
// into them: that comes in a file of its own, for the tiles near the camera.
// Until it's in, and in the mirror and the mid shadow map always, there's the
// tile's plainer shell with solid panes, so there's never a hole.
//
// A level has one shell of each building, plainer than the level below's. The
// far side of a tile can be twice as far off as the near one, and what's there
// is drawn from the tiles above, which stay loaded for as long as it does.

/**
 * All of a building's drawn from this near, m a pixel. That's from where its
 * glazing bars, 50 mm across, are a tenth of one: a lit window plainly loses
 * them sooner.
 */
export const WHOLE_BELOW = 0.45;

/** Its file's fetched by this much farther off, and let go of past that. */
const FETCHED = 1.3;
const LET_GO = 1.8;

/** Rooms go behind every wall that might hide them, m. */
const LAST = 1e6;

const MAIN = 0;
const NEAR = 1;
const MID = 2;
const MIRROR = 3;

/** Which views a tile's drawn in this frame. */
export interface Shown {
  main: boolean;
  near: boolean;
  mid: boolean;
  mirror: boolean;
}

/** What each of those can see: none if it isn't drawn. */
export interface ModelViews {
  main: Frustum;
  near: Frustum | null;
  mid: Frustum | null;
  mirror: Frustum | null;
}

/** A mesh, or one building's, on its way or in the pool. */
interface Held {
  piece: IndexedPiece;
  ready: boolean;
  gone: boolean;
}

interface Close {
  shell?: Held;
  rooms?: Held;
  panes?: Held;
}

interface Building {
  part: ModelPart;
  box: Box3;
  /** Where it is in the tile's shell, and among its panes. */
  shell: Stretch;
  panes: Stretch;
  /** And in the meshes there are for up close. */
  whole?: Record<keyof Close, Stretch>;
  close?: Close;
}

/** A tile's buildings. */
export interface ModelTile {
  readonly buildings: Building[];
  readonly level: number;
  readonly shell?: IndexedPiece;
  readonly panes?: IndexedPiece;
  /** The tile it's a quarter of, if that's in. */
  readonly above?: () => ModelTile | undefined;
  readonly box: Box3;
  readonly place: Vector3;
  /** Asks for what there is up close. None if there isn't any. */
  readonly fetch?: () => Promise<ModelData["meshes"]>;
  closeUp: "none" | "coming" | "in" | "failed";
  /** And here's what came. */
  meshes?: ModelData["meshes"];
  /** Everything's sent. */
  ready: boolean;
  shown: Shown | null;
}

/** The draw that's open in a view: neighbours in a mesh go as one. */
interface Run {
  piece: IndexedPiece | null;
  first: number;
  end: number;
  distance: number;
}

/** Where each of some counts starts, one after another. */
function stretches(counts: (Count | undefined)[]) {
  let [index, corner] = [0, 0];

  return counts.map((count): Stretch => {
    const [indices, corners] = count ?? [0, 0];
    const at = { index, indices, corner, corners };
    index += indices;
    corner += corners;

    return at;
  });
}

const all = ({ index, corners }: PackedMesh): Stretch => ({
  index: 0,
  indices: index.length,
  corner: 0,
  corners,
});

const run = (): Run => ({ piece: null, first: 0, end: 0, distance: 0 });

const OUT_OF_SIGHT: Shown = {
  main: false,
  near: false,
  mid: false,
  mirror: false,
};

export class ModelTiles {
  readonly object = new Group();
  private readonly materials: ModelMaterials;
  private readonly solid: IndexedPool;
  private readonly panes: IndexedPool;
  private readonly tiles = new Set<ModelTile>();
  /** The tile being listed, and those above it. */
  private readonly line: ModelTile[] = [];
  private readonly runs = [MAIN, NEAR, MID, MIRROR].map(() => [run(), run()]);
  /** The panes' view of those that are clear, in the main one: their last. */
  private readonly clear: number;
  private readonly changed: () => void;
  private readonly mirrored: boolean;
  /** Files and meshes on their way in. */
  private coming = 0;
  /** How many buildings had their rooms showing last frame. */
  private opened = 0;

  /**
   * `changed` is told when something else is to cast a shadow up close. A tile
   * that comes or goes is for its owner to notice.
   */
  constructor({
    multiDraw,
    mirrored,
    changed,
  }: {
    multiDraw: boolean;
    mirrored: boolean;
    changed: () => void;
  }) {
    this.changed = changed;
    this.mirrored = mirrored;

    this.materials = {
      solid: solidParts(),
      panes: panes(true),
      glass: panes(false),
    };

    const { solid, panes: closed, glass } = this.materials;

    const views: IndexedView[] = [
      { layer: 0, receiveShadow: true },
      { layer: NEAR_SHADOW_LAYER, castShadow: true, receiveShadow: true },
      { layer: MID_SHADOW_LAYER, castShadow: true, receiveShadow: true },
      ...(mirrored ? [{ layer: REFLECTION_LAYER, receiveShadow: true }] : []),
    ];

    const pool = (
      name: string,
      material: ModelMaterials["solid"],
      layout: Record<string, BufferAttribute>,
      views: IndexedView[],
      corners: number
    ) =>
      new IndexedPool(material, layout, views, name, {
        corners,
        // They share few: a flat-faced quad's four make six.
        indices: Math.ceil(1.7 * corners),
        draws: 2048,
        multiDraw,
      });

    this.solid = pool(
      "modelled buildings",
      solid,
      SOLID_LAYOUT,
      views,
      1 << 19
    );

    this.panes = pool(
      "modelled panes",
      closed,
      PANE_LAYOUT,
      [...views, { layer: 0, receiveShadow: true, material: glass, order: 0 }],
      1 << 17
    );
    this.clear = views.length;
    this.object.name = "modelled buildings";
    this.object.matrixAutoUpdate = false;
    this.object.add(
      this.solid.object,
      this.panes.object,
      modelStandIns(this.materials)
    );
  }

  /** How many files and meshes that are wanted aren't in yet. */
  get pending() {
    return this.coming;
  }

  /** Room for a tile's models, whose corner's at `x` and `z`. */
  add(
    { parts, meshes }: ModelData,
    {
      level,
      x,
      z,
      ...rest
    }: { level: number; x: number; z: number } & Pick<
      ModelTile,
      "above" | "fetch"
    >
  ): ModelTile {
    const place = new Vector3(x, 0, z);
    const shells = stretches(parts.map(({ shell }) => shell));
    const glass = stretches(parts.map(({ panes }) => panes));

    const whole = (["shell", "rooms", "panes"] as const).map((of) =>
      stretches(parts.map((part) => part.whole?.[of]))
    );

    const box = new Box3();

    const buildings = parts.map((part, i): Building => {
      const [low, high] = part.bounds;

      const own = new Box3(new Vector3(...low), new Vector3(...high)).translate(
        place
      );

      box.union(own);

      return {
        part,
        box: own,
        shell: shells[i],
        panes: glass[i],
        whole: part.whole && {
          shell: whole[0][i],
          rooms: whole[1][i],
          panes: whole[2][i],
        },
      };
    });

    const reserve = (pool: IndexedPool, mesh?: PackedMesh) =>
      mesh && pool.reserve(mesh, all(mesh), place);

    const tile: ModelTile = {
      ...rest,
      buildings,
      level,
      shell: reserve(this.solid, meshes[SHELL]),
      panes: reserve(this.panes, meshes[PANES]),
      box,
      place,
      closeUp: "none",
      ready: false,
      shown: null,
    };

    this.tiles.add(tile);

    return tile;
  }

  /** Sends about `bytes` more of a tile, and says how many: none once it's in. */
  fill(tile: ModelTile, bytes = Infinity) {
    let sent = 0;

    for (const [pool, piece] of [
      [this.solid, tile.shell],
      [this.panes, tile.panes],
    ] as const)
      if (piece && sent < bytes) sent += pool.fill(piece, bytes - sent);

    return sent;
  }

  /** It's all sent, and can be drawn. */
  place(tile: ModelTile) {
    this.fill(tile);
    tile.ready = true;
  }

  remove(tile: ModelTile) {
    if (!this.tiles.delete(tile)) return;
    tile.ready = false;

    if (tile.shell) this.solid.remove(tile.shell);

    if (tile.panes) this.panes.remove(tile.panes);
    this.letGo(tile);
  }

  /** What there is of a tile up close, if it's wanted, and only then. */
  private letGo(tile: ModelTile) {
    if (tile.closeUp !== "failed") tile.closeUp = "none";
    tile.meshes = undefined;

    for (const building of tile.buildings) {
      for (const [name, held] of Object.entries(building.close ?? {})) {
        if (held.gone) continue;
        held.gone = true;

        if (!held.ready) this.coming--;
        (name === PANES ? this.panes : this.solid).remove(held.piece);
      }

      building.close = undefined;
    }
  }

  /** Asks for a tile's file for up close. */
  private async bring(tile: ModelTile) {
    tile.closeUp = "coming";
    this.coming++;

    try {
      const meshes = await tile.fetch!();

      // It may have been let go of, and even asked for again.
      if (this.tiles.has(tile) && tile.closeUp === "coming") {
        tile.closeUp = "in";
        tile.meshes = meshes;
      }
    } catch (error) {
      console.warn("[buildings]", error);
      tile.closeUp = "failed";
    } finally {
      this.coming--;
    }
  }

  /** Sends one building's meshes as the frames have room, the nearest first. */
  private send(
    { place }: ModelTile,
    { whole }: Building,
    meshes: ModelData["meshes"],
    distance: number
  ) {
    const close: Close = {};

    for (const [name, pool] of [
      [SHELL, this.solid],
      [ROOMS, this.solid],
      [PANES, this.panes],
    ] as const) {
      const from = whole![name];

      if (!from.indices) continue;
      const piece = pool.reserve(meshes[name], from, place);
      const held: Held = { piece, ready: false, gone: false };
      close[name] = held;
      this.coming++;
      arrivals.arrived({
        rank: Layer.Buildings,
        claim: { demand: Demand.Detail, priority: distance },
        bytes: piece.bytes,
        ahead: (bytes) => (held.gone ? 0 : pool.fill(piece, bytes)),
        apply: () => {
          if (held.gone) return;
          pool.fill(piece);
          held.ready = true;
          this.coming--;
          this.changed();
        },
      });
    }

    return close;
  }

  /** Has a tile drawn this frame. */
  show(tile: ModelTile, shown: Shown) {
    if (tile.ready) tile.shown = shown;
  }

  /**
   * Lists what's to be drawn of the tiles shown. `angle` is a pixel's, in
   * radians, and `whole` has all of them as they are up close.
   */
  update(eye: Vector3, angle: number, views: ModelViews, whole = false) {
    this.solid.begin();
    this.panes.begin();
    const frustums = [views.main, views.near, views.mid, views.mirror];
    let opened = 0;

    for (const tile of this.tiles) {
      const near = tile.box.distanceToPoint(eye) * angle;

      if (tile.fetch && near > WHOLE_BELOW * LET_GO && !whole) {
        if (tile.closeUp !== "none" && tile.closeUp !== "failed")
          this.letGo(tile);
      } else if (
        tile.fetch &&
        tile.closeUp === "none" &&
        (whole || near < WHOLE_BELOW * FETCHED)
      )
        void this.bring(tile);

      if (tile.shown || tile.meshes)
        opened += this.list(
          tile,
          eye,
          angle,
          tile.shown ?? OUT_OF_SIGHT,
          frustums,
          whole
        );
      tile.shown = null;
    }

    this.solid.end();
    this.panes.end();

    // A pane casts a shadow till it's clear, and then what's behind it does.
    if (opened !== this.opened) this.changed();
    this.opened = opened;
  }

  private list(
    tile: ModelTile,
    eye: Vector3,
    angle: number,
    shown: Shown,
    frustums: (Frustum | null)[],
    whole: boolean
  ) {
    const mirror = shown.mirror && this.mirrored;
    const on = [shown.main, shown.near, shown.mid, mirror];
    const { meshes } = tile;
    const { line } = this;
    let opened = 0;
    line.length = 0;

    for (
      let next: ModelTile | undefined = tile;
      next && (next === tile || next.ready);
      next = next.above?.()
    )
      line.push(next);

    for (const building of tile.buildings) {
      const { box, part } = building;
      const distance = box.distanceToPoint(eye);
      const scale = distance * angle;

      if (scale >= part.limit) continue;
      const near = whole || scale < WHOLE_BELOW;

      // In view or not, so there's nothing to wait for as the camera turns.
      if (near && meshes && building.whole)
        building.close ??= this.send(tile, building, meshes, distance);

      if (!on.includes(true)) continue;
      const { close } = building;
      const detailed = near && close?.shell?.ready;
      let [from, own] = [tile, building];

      for (
        let i = 1;
        i < line.length &&
        own.part.above !== undefined &&
        scale >= willDo(line[i].level);
        i++
      ) {
        from = line[i];
        own = from.buildings[own.part.above];
      }

      const clear =
        part.open !== undefined &&
        (whole || scale < part.open) &&
        !!close?.rooms?.ready &&
        !!close.panes?.ready;

      if (clear) opened++;

      for (let view = MAIN; view <= MIRROR; view++) {
        if (!on[view] || !frustums[view]?.intersectsBox(box)) continue;

        // The same shell in them all, or one would be in another's shadow.
        if (detailed) this.whole(this.solid, close.shell!, view, distance);
        else this.append(this.solid, view, from.shell, own.shell, distance);

        if (clear && view <= NEAR) {
          this.whole(this.solid, close.rooms!, view, distance + LAST);

          if (view === MAIN)
            // What's behind the rest of the glass goes first.
            this.whole(this.panes, close.panes!, this.clear, -distance);
        } else if (detailed && close.panes?.ready)
          this.whole(this.panes, close.panes, view, distance);
        else this.append(this.panes, view, from.panes, own.panes, distance);
      }
    }

    for (let view = MAIN; view <= MIRROR; view++) {
      this.close(this.solid, view);
      this.close(this.panes, view);
    }

    return opened;
  }

  /** Draws all of a piece. */
  private whole(
    pool: IndexedPool,
    { piece }: Held,
    view: number,
    distance: number
  ) {
    pool.draw(piece, view, 0, piece.from.indices, distance);
  }

  private runOf(pool: IndexedPool, view: number) {
    return this.runs[view][pool === this.solid ? 0 : 1];
  }

  /** Draws some of a piece, along with what's before it if that's next to it. */
  private append(
    pool: IndexedPool,
    view: number,
    piece: IndexedPiece | undefined,
    { index, indices }: Stretch,
    distance: number
  ) {
    if (!piece || !indices) return;
    const open = this.runOf(pool, view);

    if (open.piece !== piece || open.end !== index) {
      this.close(pool, view);
      open.piece = piece;
      open.first = index;
      open.distance = distance;
    }

    open.end = index + indices;
    open.distance = Math.min(open.distance, distance);
  }

  /** Draws what's open in a view. */
  private close(pool: IndexedPool, view: number) {
    const open = this.runOf(pool, view);
    const { piece, first, end, distance } = open;

    if (!piece) return;
    pool.draw(piece, view, first, end - first, distance);
    open.piece = null;
  }

  measureStorage(storage: TileStorage) {
    this.solid.measureStorage(storage);
    this.panes.measureStorage(storage);
  }

  dispose() {
    for (const tile of this.tiles) this.remove(tile);
    this.solid.dispose();
    this.panes.dispose();

    for (const material of Object.values(this.materials)) material.dispose();
  }
}

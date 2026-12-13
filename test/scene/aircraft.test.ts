import sharp from "sharp";
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { createAircraft } from "../../src/components/scene/flights/aircraftModels";
import {
  aircraftDesign,
  aircraftLevel,
  designIds,
  paintAtlas,
  paintPanel,
  fleet,
  showLivery,
  registrationIndex,
} from "../../src/components/scene/flights/fleet";

describe("Wellington aircraft", () => {
  it.each(designIds)(
    "keeps %s to scale with progressively simpler meshes",
    (id) => {
      const design = fleet[id];
      let last = Infinity;

      for (const level of ["Close", "Medium", "Low", "Far"] as const) {
        const geometry = createAircraft(id, level, true);
        const { position, color } = geometry.attributes;
        expect(position.count).toBeLessThan(last);
        last = position.count;

        for (const a of Object.values(geometry.attributes)) {
          expect(a.count).toBe(position.count);
          expect(a.array.every(Number.isFinite)).toBe(true);
        }

        expect(
          color.array.every((c, i) => c === color.array[i - (i % 3)])
        ).toBe(true);
        geometry.computeBoundingBox();
        const box = geometry.boundingBox!;

        if (level !== "Far") expect(box.min.y).toBeCloseTo(-design.ride, 2);

        if (!design.rotors.some((r) => r.axis === "y")) {
          const span = (box.max.x - box.min.x) * design.length;
          expect(Math.abs(span - design.span)).toBeLessThan(0.12);
        }

        geometry.dispose();
      }
    }
  );

  it.each([
    ["iwn", 10.68, 10.69, 3],
    ["rescue", 11.69, 10.8, 5],
  ] as const)(
    "keeps the %s rotor sweep and duct aligned with the fuselage",
    (id, length, span, blades) => {
      const design = fleet[id];
      const [main, tail] = design.rotors;
      expect(design.length).toBe(length);
      expect(main).toMatchObject({ axis: "y", blades });
      expect(main.radius * 2 * length).toBeCloseTo(span);
      expect(tail).toMatchObject({ axis: "x", blades: 10 });
      const [, y, z] = tail.hubs[0];

      for (const level of ["Close", "Medium", "Low"] as const) {
        const geometry = createAircraft(id, level);
        geometry.computeBoundingBox();
        expect(geometry.boundingBox!.min.z).toBeCloseTo(-0.5);
        expect(geometry.boundingBox!.max.z).toBeCloseTo(0.5);
        // Cast outwards in the turning plane, starting just outside the hub.
        const shroud = new Mesh(geometry, new MeshBasicMaterial());
        const centre = new Vector3(0, y, z);

        for (let i = 0; i < 36; i++) {
          const angle = ((i + 0.5) * Math.PI) / 18;

          const ray = new Raycaster(
            centre,
            new Vector3(0, Math.cos(angle), Math.sin(angle)),
            0.02
          );

          const [wall] = ray.intersectObject(shroud);
          expect(wall.distance).toBeGreaterThan(tail.radius);
          expect(wall.distance).toBeLessThan(tail.radius + 0.003);
        }

        shroud.material.dispose();
        geometry.dispose();
      }
    }
  );

  it.each([
    ["kingAir", ["ZK-LFA", "ZK-LFI", "ZK-LFL"]],
    ["caravan", ["ZK-SAA", "ZK-SAW", "ZK-SAY"]],
  ] as const)(
    "shows each %s registration on both sides without changing the mesh",
    (id, codes) => {
      const unmarked = createAircraft(id, "Close", false, -1);
      const previous = new Set<number>();

      for (const [i, registration] of codes.entries()) {
        const fix = { registration, type: null, callsign: null };
        expect(aircraftDesign(fix)).toBe(id);
        expect(showLivery(id, fix)).toBe(true);
        expect(
          registrationIndex(id, registration.replace("-", "").toLowerCase())
        ).toBe(i);
        const mesh = createAircraft(id, "Close", false, i);
        const { position, uv } = mesh.attributes;
        expect(position.array).toEqual(unmarked.attributes.position.array);
        const sides = new Set<boolean>();
        let first = Infinity;

        for (let j = 0; j < uv.count; j++) {
          if (uv.getX(j) === unmarked.attributes.uv.getX(j)) continue;
          sides.add(position.getX(j) > 0);
          first = Math.min(first, uv.getX(j));
        }

        expect(sides.size).toBe(2);
        expect(previous.has(first)).toBe(false);
        previous.add(first);
        mesh.dispose();
      }

      unmarked.dispose();
    }
  );

  it("keeps unrelated BE20s neutral and positions the King Air propellers clear of the fuselage", () => {
    const aircraft = { type: "BE20", registration: "ZK-ABC", callsign: null };
    expect(aircraftDesign(aircraft)).toBe("kingAir");
    expect(showLivery("kingAir", aircraft)).toBe(false);
    expect(registrationIndex("kingAir", aircraft.registration)).toBe(-1);

    const {
      length,
      rotors: [prop],
    } = fleet.kingAir;

    expect(prop.hubs).toHaveLength(2);
    const [[left], [right, , z]] = prop.hubs;
    expect((right - left) * length).toBeCloseTo(5.23, 1);
    expect((z + 0.5) * length).toBeCloseTo(1.6, 1);
    expect(prop.radius * length * 2).toBeCloseTo(2.5, 1);
  });

  it("matches Wellington's replacement rescue aircraft even without an ICAO type", () => {
    const flight = { registration: "ZK-IXS", type: null, callsign: null };
    expect(aircraftDesign(flight)).toBe("rescue");
    expect(showLivery("rescue", flight)).toBe(true);
    expect(aircraftDesign({ registration: null, type: "EC45" })).toBe("rescue");
    expect(showLivery("rescue", { registration: null, callsign: null })).toBe(
      false
    );
    expect(aircraftDesign({ registration: null, type: "BK17" })).toBeNull();
  });

  it.each(["a320", "a321"] as const)(
    "locates the %s inlets and wing together",
    (id) => {
      const { length } = fleet[id];
      const geometry = createAircraft(id, "Close");
      const { position } = geometry.attributes;

      let inlet = Infinity,
        wing = Infinity;

      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i) * length;
        const y = position.getY(i) * length;
        const station = (position.getZ(i) + 0.5) * length;

        if (x > 4.3 && x < 7.3 && y < -1.8) inlet = Math.min(inlet, station);

        if (Math.abs(x - 6.16) < 0.01 && Math.abs(y + 0.64) < 0.01)
          wing = Math.min(wing, station);
      }

      expect(inlet).toBeCloseTo(id === "a320" ? 11.14 : 15.4, 1);
      expect(wing - inlet).toBeCloseTo(3.76, 1);
      geometry.dispose();
    }
  );

  it("matches aircraft registrations and ICAO types while keeping other operators unbranded", () => {
    expect(aircraftDesign({ registration: "ZK-SAA", type: "C208" })).toBe(
      "caravan"
    );
    expect(aircraftDesign({ registration: "ZK-PDM", type: "C208" })).toBeNull();
    expect(aircraftDesign({ registration: "ZK-IWN", type: null })).toBe("iwn");
    expect(aircraftDesign({ registration: null, type: "DH8C" })).toBe("dash");
    expect(aircraftDesign({ registration: null, type: "AT76" })).toBe("atr");
    expect(aircraftDesign({ registration: null, type: "A21N" })).toBe("a321");
    expect(aircraftDesign({ registration: null, type: "B738" })).toBe("b738");
    expect(aircraftDesign({ registration: null, type: "B737" })).toBeNull();
    expect(showLivery("a320", { registration: null, callsign: "JST251" })).toBe(
      false
    );
    expect(showLivery("a320", { registration: null, callsign: "ANZ123" })).toBe(
      true
    );
  });
  it("uses operating callsigns and keeps other 737s neutral", () => {
    expect(
      aircraftDesign({ registration: null, type: "A320", callsign: "JST250" })
    ).toBe("j320");
    expect(
      aircraftDesign({ registration: null, type: "A21N", callsign: "JQ250" })
    ).toBe("j321");
    expect(showLivery("b738", { registration: null, callsign: "QFA171" })).toBe(
      true
    );
    expect(showLivery("b738", { registration: null, callsign: "VOZ123" })).toBe(
      false
    );
  });
  it("keeps both sides of every aircraft inside the baked paint atlas", async () => {
    const { width, height, rowHeight } = paintAtlas;
    const info = await sharp("public/aircraft/paint.png").metadata();
    expect(info).toMatchObject({ width, height });
    expect(designIds.toSorted()).toEqual(Object.keys(fleet).sort());

    const rectangles: { x: number; y: number; endX: number; endY: number }[] =
      [];

    for (const id of designIds) {
      for (const right of [false, true]) {
        const { x, y, scale } = paintPanel(id, right);

        const endX = x + 1000 * scale,
          endY = y + rowHeight * scale;

        expect(x).toBeGreaterThanOrEqual(0);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(endX).toBeLessThanOrEqual(width);
        expect(endY).toBeLessThanOrEqual(height);
        expect(
          rectangles.some(
            (r) => x < r.endX && endX > r.x && y < r.endY && endY > r.y
          )
        ).toBe(false);
        rectangles.push({ x, y, endX, endY });
      }
    }
  });
  it("recognises the two reference registrations without a callsign", () => {
    expect(aircraftDesign({ type: "B738", registration: "VH-VYG" })).toBe(
      "b738"
    );
    expect(showLivery("b738", { registration: "VH-VYG", callsign: null })).toBe(
      true
    );
    expect(aircraftDesign({ type: "A320", registration: "VH-VFV" })).toBe(
      "j320"
    );
  });
  it("uses the same four ranges as the browser", () => {
    expect([32, 33, 90, 91, 240, 241].map(aircraftLevel)).toEqual([
      "Far",
      "Low",
      "Low",
      "Medium",
      "Medium",
      "Close",
    ]);
  });
});

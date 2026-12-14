import sharp from "sharp";
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { airframeFor } from "../../src/components/scene/flights/airframes";
import { createAircraft } from "../../src/components/scene/flights/aircraftModels";
import {
  aircraftDesign,
  isVisitor,
  symmetricPaint,
  paintIds,
  trainerFamily,
  aircraftLevel,
  designIds,
  paintAtlas,
  paintPanel,
  fleet,
  showLivery,
  registrationIndex,
} from "../../src/components/scene/flights/fleet";

import {
  exemplars,
  visitors,
  visitorPanel,
} from "../../src/components/scene/flights/visitors";
import { examples } from "../../src/components/scene/flights/visitorDrawings";

describe("Wellington aircraft", () => {
  it("covers all type codes in the 14 Nov to 14 Dec 2026 Wellington replay", () => {
    const types =
      `A109 A20N A21N A320 AEST AGSH AS50 AT75 AT76 B06 B350 B38M B429 B734
B738 B752 B789 BCS1 BCS3 BE20 BE33 BE40 BE55 BE9L BK17 BL8 BN2P BT36
C130 C150 C152 C172 C177 C180 C182 C185 C206 C208 C25A C25B C30J C404
C425 C510 C680 C82R CJ6 CL60 CORS CRER CRES DA40 DA42 DH82 DH8C DHC2
EC20 F2TH F406 F900 FU24 GA8 GLF5 GLF6 GLID GLIM H269 H500 HR20 HROC
JS31 JS32 JUNR M20P M9 MXS NH90 P208 P28A P28R P46T P8 PA18 PA27
PA31 PA32 PA34 PA38 PA44 PAY4 PNR3 PTS2 R44 RV12 RV4 RV6 RV7 S22T
S76 SA02 SF34 SIRA SR22 SSTL STRK SVNH T6 TEX2`.split(/\s+/);

    for (const type of types)
      expect(aircraftDesign({ type, registration: null }), type).not.toBeNull();
  });

  it.each([
    ["ZKWAC", "PA38", "tomahawk"],
    ["ZKEKE", "C172", "skyhawk"],
  ] as const)(
    "identifies %s with or without its type and reserves the paint for that aircraft",
    (callsign, type, id) => {
      for (const a of [
        { callsign, registration: null, type: null },
        { callsign: null, registration: callsign.replace("ZK", "zk-"), type },
      ]) {
        expect(aircraftDesign(a)).toBe(id);
        expect(showLivery(id, a)).toBe(true);
      }

      const other = { callsign: "ZKABC", registration: null, type };
      expect(aircraftDesign(other)).toBe(type === "C172" ? "cessna" : id);
      expect(showLivery(id, other)).toBe(false);
      const design = fleet[id];
      expect(design.rotors[0]).toMatchObject({ axis: "z", blades: 2 });
      expect(design.retracts).toBe(false);
      expect(design.tip[1]).toBe(id === "skyhawk" ? 0.103 : 0.005);
    }
  );

  it("keeps the Westpac H145 when the callsign or registration drops out", () => {
    for (const info of [
      { callsign: "CFL06" },
      { hex: "c83353" },
      { registration: "ZK-IXM" },
      { registration: "ZK-IXS", type: "H500" },
    ]) {
      const a = {
        registration: null,
        hex: "",
        callsign: null,
        category: null,
        type: null,
        fixes: [],
        ...info,
      };

      expect(airframeFor(a)).toMatchObject({
        design: "rescue",
        shape: "helicopter",
        length: 11.69,
      });
      expect(showLivery("rescue", a)).toBe(true);
    }

    expect(aircraftDesign({ registration: "ZK-IDS", type: "H500" })).toBe(
      "H500"
    );
    expect(
      aircraftDesign({
        registration: "ZK-IIX",
        type: "BK17",
        callsign: "CFL12",
      })
    ).toBe("BK17");
  });

  it("keeps unresolved aircraft neutral and distinct from positive matches", () => {
    const a = {
      registration: null,
      hex: "000001",
      callsign: null,
      category: "A1",
      type: null,
      fixes: [],
    };

    expect(aircraftDesign(a)).toBeNull();
    expect(airframeFor(a).design).toBe("cessna");
    expect(showLivery("cessna", a)).toBe(false);
    expect(airframeFor({ ...a, category: "A7" }).shape).toBe("helicopter");
    expect(aircraftDesign({ ...a, hex: "7c78b4" })).toBe("a320");
    expect(airframeFor({ ...a, type: "C510" }).shape).toBe("jet");
    expect(airframeFor({ ...a, type: "DA42" }).shape).toBe("twin");
  });
  it("shares the trainer surfaces and full-resolution artwork across related types", () => {
    for (const [family, types] of [
      [
        "cessna",
        [
          "C150",
          "C152",
          "C172",
          "C177",
          "C180",
          "C182",
          "C185",
          "C206",
          "C82R",
        ],
      ],
      ["cherokee", ["P28A", "PA28", "P28R", "PA32"]],
    ] as const) {
      for (const type of types) {
        const aircraft = { type, registration: null };
        const id = aircraftDesign(aircraft)!;
        expect(trainerFamily(id)).toBe(family);
        expect(showLivery(id, aircraft)).toBe(false);
        expect(paintPanel(id, true)).toEqual(paintPanel(family, false));
        expect(paintPanel(id, false).scale).toBe(1);
        expect(fleet[id].retracts).toBe(type === "P28R" || type === "C82R");
      }
    }
  });

  it("uses the same mesh for the club Skyhawk and the neutral Cessna", () => {
    const club = createAircraft("skyhawk", "Close");
    const neutral = createAircraft("cessna", "Close");
    expect(club.attributes.position.array).toEqual(
      neutral.attributes.position.array
    );
    expect(club.attributes.uv.array).not.toEqual(neutral.attributes.uv.array);
    club.dispose();
    neutral.dispose();
  });

  it.each(["cessna", "C82R", "cherokee", "P28R"] as const)(
    "only raises the wheels on retractable variants of %s",
    (id) => {
      const airborne = createAircraft(id, "Close", false);
      airborne.computeBoundingBox();
      const lowest = airborne.boundingBox!.min.y;

      if (fleet[id].retracts) expect(lowest).toBeGreaterThan(-0.1);
      else expect(lowest).toBeCloseTo(-fleet[id].ride, 3);
      airborne.dispose();
    }
  );

  it("keeps generic airliners neutral and preserves the reported size", () => {
    const aircraft = {
      hex: "",
      registration: null,
      category: "A3",
      callsign: "ANZ123",
      fixes: [],
    };

    for (const type of [
      "B737",
      "B738",
      "B734",
      "B38M",
      "BCS1",
      "BCS3",
      "A319",
      null,
    ]) {
      const a = { ...aircraft, type };
      expect(airframeFor(a).design).toBe("a320");
      expect(showLivery("a320", a)).toBe(false);
    }

    expect(showLivery("a321", { ...aircraft, type: "A333" })).toBe(false);
    expect(showLivery("a321", { ...aircraft, type: "A21N" })).toBe(true);
    expect(airframeFor({ ...aircraft, type: "B734" }).length).toBe(36.45);
    expect(
      aircraftDesign({ ...aircraft, type: "B738", callsign: "QFA171" })
    ).toBe("b738");
  });

  it("assigns each visitor to a drawn exemplar and a baked cabin panel", () => {
    const ids = designIds.filter(isVisitor);
    const families = new Set(ids.map((id) => visitors[id].family));
    expect(families.size).toBe(16);

    for (const family of families) {
      const id = exemplars[family];
      expect(visitors[id].family).toBe(family);
      expect(new URL(examples[family].drawing).protocol).toBe("https:");
      expect(visitorPanel(id)).toBe(id);
    }

    for (const id of ids) {
      const panel = visitorPanel(id);
      expect(paintIds).toContain(panel);
      expect(visitors[panel].family).toBe(visitors[id].family);
      expect(paintPanel(id, true)).toEqual(paintPanel(panel, false));
      expect(paintPanel(id, false).scale).toBeGreaterThanOrEqual(0.5);
    }
  });

  it("keeps the Glass Goose propeller clear of the hull", () => {
    expect(aircraftDesign({ registration: "ZK-SEA", type: null })).toBe("AGSH");
    const prop = visitors.AGSH.rotors[0];
    const [, y, z] = prop.hubs[0];
    const hull = createAircraft("AGSH", "Close");
    const mesh = new Mesh(hull, new MeshBasicMaterial());

    const ray = new Raycaster(
      new Vector3(0, y, z),
      new Vector3(0, -1, 0),
      0.03
    );

    const [hit] = ray.intersectObject(mesh);
    expect(hit.distance).toBeGreaterThan(prop.radius);
    mesh.material.dispose();
    hull.dispose();
  });

  it("keeps the 787 engine nacelles above the wheel contact plane", () => {
    const clean = createAircraft("B789", "Close", false);
    clean.computeBoundingBox();
    expect(clean.boundingBox!.min.y).toBeGreaterThan(-fleet.B789.ride + 0.004);
    clean.dispose();
  });

  it("keeps the drawn high wings attached to the cabin", () => {
    for (const id of ["P208", "GA8"] as const) {
      const hull = createAircraft(id, "Close");
      const mesh = new Mesh(hull, new MeshBasicMaterial());

      const ray = new Raycaster(
        new Vector3(0.021, 0.25, -0.15),
        new Vector3(0, -1, 0)
      );

      const [wing, roof] = ray.intersectObject(mesh);
      expect(wing.point.y).toBeGreaterThan(0.09);
      expect(roof.point.y).toBeGreaterThan(wing.point.y - 0.032);
      mesh.material.dispose();
      hull.dispose();
    }
  });

  it("sets the propulsion and gear for each family", () => {
    expect(fleet.GLID.rotors).toHaveLength(0);
    expect(fleet.C30J.rotors[0].hubs).toHaveLength(4);
    expect(fleet.C30J.rotors[0].blades).toBe(6);
    expect(fleet.C130.rotors[0].blades).toBe(4);
    expect(fleet.cherokee.retracts).toBe(false);
    expect(fleet.P28R.retracts).toBe(true);
    expect(fleet.BK17.rotors[1].blades).toBe(2);
    expect(fleet.C208.length).toBeLessThan(fleet.caravan.length);
  });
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
    ["C208", ["ZK-PDM", "ZK-SAN"]],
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
    expect(aircraftDesign({ registration: null, type: "BK17" })).toBe("BK17");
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
    expect(aircraftDesign({ registration: "ZK-PDM", type: "C208" })).toBe(
      "C208"
    );
    expect(aircraftDesign({ registration: "ZK-IWN", type: null })).toBe("iwn");
    expect(aircraftDesign({ registration: null, type: "DH8C" })).toBe("dash");
    expect(aircraftDesign({ registration: null, type: "AT76" })).toBe("atr");
    expect(aircraftDesign({ registration: null, type: "A21N" })).toBe("a321");
    expect(aircraftDesign({ registration: null, type: "B738" })).toBe("a320");
    expect(aircraftDesign({ registration: null, type: "B737" })).toBe("a320");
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

    for (const id of paintIds) {
      if (symmetricPaint(id))
        expect(paintPanel(id, false)).toEqual(paintPanel(id, true));

      for (const right of symmetricPaint(id) ? [false] : [false, true]) {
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

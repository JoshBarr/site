// npm run build:assets -- aircraft
// Two sides per design, painted in nose-to-tail coordinates. Red stores
// greyscale paint, excess green the window lighting mask, excess blue glass.
// A lower blue value encodes the photo registration in browser previews.
import {
  visitors,
  type VisitorId,
} from "../../src/components/scene/flights/visitors";
import sharp from "sharp";
import { mkdirSync, readFileSync } from "node:fs";
import {
  paintIds,
  symmetricPaint,
  isVisitor,
  paintPanel,
  registrationPanel,
  registrations,
  paintAtlas,
  type DesignId,
} from "../../src/components/scene/flights/fleet";

function path(d: string, fill: string) {
  return `<path d="${d}" fill="${fill}"/>`;
}

function line(d: string, width = 1, stroke = "#999") {
  return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}"/>`;
}

function box(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  paint: string,
  edge = "#aaa"
) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${paint}" stroke="${edge}" stroke-width="1"/>`;
}

function title(
  text: string,
  x: number,
  y: number,
  size: number,
  reverse: boolean,
  fill = "#222"
) {
  return `<text transform="translate(${x},${y}) scale(${reverse ? -1 : 1},1) skewX(-12)" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="${size}" font-weight="bold" letter-spacing="0.65" fill="${fill}">${text}</text>`;
}

const glass = "#1515ef",
  pane = "#1aaafa";

const koru = readFileSync("scripts/flights/airnz-koru.svg", "utf8");

const airNZWordmark = readFileSync(
  "scripts/flights/airnz-wordmark.svg",
  "utf8"
);

const fern = readFileSync("scripts/flights/airnz-fern.svg", "utf8");

// Positions taken from the side views in plans/vehicles. The letters follow
// the curve above the windows. The koru always points towards the nose.
const airNZ = {
  a320: {
    title: [161, -40, 240, 16],
    tail: [907, -110, 3],
    fern: [609, -89, 1.05, 1.05],
    black:
      "M380 90 C536 70 529 -24 656 -51 C740 -69 787 -25 840 -134 L880 -246 H1005 V90Z",
    doors: [125, 383, 405, 819],
    windows: [162, 792, 16],
  },
  a321: {
    title: [135, -36, 204, 14],
    tail: [921, -93, 2.52],
    fern: [670, -75, 0.89, 0.89],
    black:
      "M446 90 C576 48 562 -21 695 -43 C779 -57 824 -21 865 -116 L912 -246 H1005 V90Z",
    doors: [111, 435, 459, 636, 825],
    windows: [141, 818, 14],
  },
  atr: {
    title: [125, -38, 185, 13],
    tail: [891, -114, 2.6],
    fern: [637, -75, 1, 0.93],
    black: "M395 90 C545 46 523 -25 658 -52 L777 -93 L866 -246 H1005 V90Z",
    doors: [206, 765],
    windows: [204, 727, 21],
  },
  dash: {
    title: [211, -29, 148, 11],
    tail: [916, -112, 2.55],
    fern: [655, -92, 0.92, 0.96],
    black: "M336 90 C457 54 509 34 568 -28 L646 -92 L864 -246 H1005 V90Z",
    doors: [189, 530],
    windows: [233, 618, 20],
  },
};

function airNZPaint(id: keyof typeof airNZ, reverse: boolean) {
  const marks = airNZ[id];
  const [x, y, width, height] = marks.title;
  const [cx, cy, scale] = marks.tail;
  const [fx, fy, sx, sy] = marks.fern;
  const prop = id === "atr" || id === "dash";

  let art = path(marks.black, "#202020");
  art += lettering(fern, fx, fy, false, sx, sy);
  art += lettering(koru, cx - 16.25 * scale, cy - 17.5 * scale, false, scale);

  if (!prop) {
    // Winglet panel above the cabin at twice the side-view resolution.
    art += path("M465 -236 H670 V-84 H465Z", "#202020");
    art +=
      id === "a320"
        ? lettering(koru, 555, -164, false, 0.8)
        : lettering(koru, 567, -151, false, 0.68);
  }

  for (let station = 85; station < 875; station += 45)
    art += line(`M${station} -62 v126`, 0.45, "#8886");

  for (const station of marks.doors) {
    const colour = station > 600 ? "#777" : "#aaa";
    const overWing = !prop && station > 350 && station < 500;
    const top = overWing || (id === "atr" && station === 206) ? -20 : -38;
    art += box(station - 10, top, 20, 16 - top, 4, "none", colour);
    art += line(`M${station - 5} -14 h10 M${station - 9} 12 h18`, 1, colour);
  }

  const [start, end, pitch] = marks.windows;
  const w = prop ? 10 : 7;

  for (let station = start; station < end; station += pitch) {
    if (
      marks.doors.some((door) => Math.abs(station - door) < 15) &&
      !(id === "atr" && station === start)
    )
      continue;
    art += box(
      station - w / 2,
      -10,
      w,
      prop ? 13 : 9,
      w / 2.4,
      pane,
      station > 603 ? "#ddd" : "#bbb"
    );
  }

  return (
    art +
    lettering(
      airNZWordmark,
      reverse ? x + width : x,
      y,
      reverse,
      width / 168.5,
      height / 14.25
    )
  );
}

const qantasWordmark = readFileSync("scripts/flights/qantas.svg", "utf8");
const jetstarWordmark = readFileSync("scripts/flights/jetstar.svg", "utf8");

// Text reads left to right on both sides, while the kangaroo always
// faces forward. Dimensions here are in thousandths of body length.
function lettering(
  art: string,
  x: number,
  y: number,
  reverse: boolean,
  sx = 1,
  sy = sx
) {
  return `<g transform="translate(${x} ${y}) scale(${reverse ? -sx : sx} ${sy})">${art}</g>`;
}

function caption(
  text: string,
  x: number,
  y: number,
  size: number,
  reverse: boolean,
  fill = "#333"
) {
  return lettering(
    `<text text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="${size}" fill="${fill}">${text}</text>`,
    x,
    y,
    reverse
  );
}

// Outline traced in side elevation from the supplied VH-VYG photo.
// The same mark is repeated at two smaller scales on the cowl and nose.
function kangaroo(x: number, y: number, scale: number, colour: string) {
  const shape = path(
    "M0 192 Q21 162 61 137 C74 128 72 116 52 114 C40 113 22 112 22 108 Q31 97 48 90 Q52 90 48 98 Q47 106 56 101 C77 80 92 68 113 56 Q147 37 154 0 L148 32 C143 58 113 71 100 95 Q88 112 88 138 Q88 142 82 143 Q35 156 0 192Z",
    colour
  );

  return lettering(shape, x, y, false, scale);
}

function qantasPaint(reverse: boolean) {
  let art = path(
    "M650 58 C704 37 754 -13 816 -77 L947 -248 H1010 V62Z",
    "#aaa"
  );

  art += path("M698 51 L813 -72 L959 -248 H1010 V62Z", "#585858");
  art += kangaroo(833, -193, 0.99, "#fafafa");
  art += path(
    "M834 -2 Q880 -49 914 -52 Q915 -98 949 -122 Q969 -138 978 -154 Q973 -131 946 -109 Q920 -87 920 -56 Q920 -51 916 -51 Q866 -35 834 -2Z",
    "#dfdfdf"
  );
  art += lettering(
    qantasWordmark,
    reverse ? 367 : 166,
    -38,
    reverse,
    1.29,
    0.91
  );
  art += caption("Spirit of Australia", 467, -25, 14, reverse);
  art += caption("VH-VYG", 719, -22, 9, reverse, "#f3f32a");
  art += line("M980 -223 L951 -96 M888 -56 L954 -56", 0.6, "#777");
  art +=
    '<circle cx="74" cy="12" r="8" fill="none" stroke="#888" stroke-width=".6"/>';
  art += kangaroo(69, 6, 0.064, "#525252");

  // Australian flag above the rear cabin.
  art += lettering(
    '<rect width="16" height="7" fill="#303030"/>' +
      line(
        "M0 0L8 4M0 4L8 0M4 0V4M0 2H8 M3 5h2 M11 2h1 M14 3h1 M12 5h1",
        0.7,
        "white"
      ),
    reverse ? 692 : 676,
    -30,
    reverse
  );

  // The engine shells use an otherwise empty patch above the cabin.
  art += path("M142 -222H462V-72H142Z", "#ededed");
  art += kangaroo(276, -180, 0.33, "#484848");
  art += line("M209 -149h12m-6 2v31 M326 -143h8", 2, "#aaa");

  return art;
}

function jetstarPaint(long: boolean, reverse: boolean) {
  const scale = long ? 0.845 : 1;
  let art = path("M0 -250 H1000 V120 H0Z", "#cecece");
  const x = long ? 246 : 280;
  art += lettering(
    jetstarWordmark,
    x + (reverse ? 113 : -113) * scale,
    -51 * scale,
    reverse,
    1.235 * scale,
    1.22 * scale
  );
  art += caption(
    "All day, every day, low fares",
    x - 62 * scale,
    19 * scale,
    8 * scale,
    reverse,
    "#626262"
  );
  art += caption(
    long ? "AIRBUS A321neo" : "AIRBUS A320",
    long ? 745 : 709,
    -2,
    5.5,
    reverse
  );

  if (!long) art += caption("VH-VFV", 709, -21, 9, reverse, "#cece2a");

  // The tail carries just the first three letters, running diagonally up
  // the port side and down the starboard side. The star changes ends.
  const jet = `<svg width="59.8" height="51" overflow="hidden">${jetstarWordmark}</svg>`;

  const tail = reverse
    ? `<g transform="translate(881 -187) scale(-1 1) rotate(47) scale(2.25)">${jet}</g>` +
      path(
        "M791 -88 L799 -48 L845 -58 L817 -21 L845 12 L795 2 L767 36 L767 -5 L726 -17 L767 -32Z",
        "#757575"
      )
    : `<g transform="translate(712 -30) rotate(-47) scale(2.38)">${jet}</g>` +
      path(
        "M886 -168 L907 -150 L941 -179 L925 -135 L950 -111 L914 -111 L894 -65 L890 -108 L854 -111 L884 -136Z",
        "#757575"
      );

  art += `<g transform="translate(${1000 * (1 - scale)} 0) scale(${scale})">${tail}</g>`;

  return art;
}

function airlineDoors(qantas: boolean, long: boolean) {
  const doors = qantas
    ? [128, 426, 451, 820]
    : long
      ? [101, 405, 611, 848]
      : [143, 395, 417, 786];

  let art = "";

  for (const [i, x] of doors.entries()) {
    const overwing = !long && (i === 1 || i === 2);
    const ink = i === 3 ? "#eee" : "#aaa";
    const half = overwing ? 7 : long ? 10 : 12;
    const top = overwing ? -24 : long ? -34 : -39;
    const h = overwing ? 25 : long ? 42 : 48;
    art += box(x - half, top, half * 2, h, 3, "none", ink);
    art += line(
      `M${x - half} ${top + h - 2}h${half * 2} M${x - 4} -11h8`,
      1,
      ink
    );

    if (overwing) art += box(x - 3, -18, 6, 8, 2, pane, "#ccc");
    else art += box(x - 1, -18, 2, 2, 1, glass, ink);
  }

  // Windows go through the Jetstar lettering and have pale surrounds.
  const pitch = qantas ? 13.3 : long ? 11.75 : 13.9;
  const start = qantas ? 169 : long ? 138 : 174;
  const end = qantas ? 775 : long ? 813 : 748;

  for (let i = 0; start + i * pitch < end; i++) {
    const x = start + i * pitch;

    if (doors.some((d) => Math.abs(x - d) < 12)) continue;

    if (qantas && (i === 14 || i === 16)) continue;
    art += box(x - 3.5, -17, 7, 9, 2.8, pane, "#e7e7e7");
  }

  return art;
}

function airliner(
  id: keyof typeof airNZ | "b738" | "j320" | "j321",
  reverse: boolean
) {
  const prop = id === "dash" || id === "atr",
    long = id === "a321" || id === "j321";

  const jetstar = id === "j320" || id === "j321",
    qantas = id === "b738";

  let art = "";

  if (jetstar || qantas) {
    art = qantas ? qantasPaint(reverse) : jetstarPaint(long, reverse);
    art += airlineDoors(qantas, long);

    if (jetstar) art += box(61, 8, 10, 8, 2, "none", "#aaa");
    art += line("M106 26v12M100 26v12M96 29h13M77 26h7", 0.7, "#999");
  } else {
    art = airNZPaint(id, reverse);
  }

  art += path(
    prop
      ? id === "dash"
        ? "M-8 -10 H92 L102 -26 H-5Z M96 -10 L107 -26 H133 L133 -10Z"
        : "M-8 -13 H53 L67 -30 H-5Z M61 -13 L73 -30 H88 L91 -13Z"
      : qantas
        ? "M-8 -9 H44 L52 -21 H-8Z M49 -9 L57 -21 H76 L78 -8Z M82 -8 L80 -21 L92 -19 L95 -9Z"
        : "M-8 -11 H40 L45 -24 H-5Z M45 -11 L49 -24 H65 L67 -11Z M71 -11 L70 -24 H81 L86 -12Z",
    glass
  );

  if (jetstar || qantas) {
    for (let x = 85; x < 875; x += 45)
      art += line(`M${x} -62 v126`, 0.45, "#8884");
  }

  art += line("M23 14 H46 M68 27 H82 M92 29 H104", 1.5);

  return art;
}

// The website lockup places the gull beside the type. On ZK-SAA the
// gull faces the nose on both sides and the lettering reads forwards.
const soundsType = readFileSync("scripts/flights/sounds-air.svg", "utf8");
const soundsGull = readFileSync("scripts/flights/sounds-gull.svg", "utf8");
const lifeMark = readFileSync("scripts/flights/life-flight.svg", "utf8");

function caravan(reverse: boolean, short = false) {
  let art = path(
    "M575 82 Q637 51 720 -63 L869 -113 L939 -235 H1005 V90Z",
    "#818181"
  );

  art += lettering(soundsGull, 997, -249, true, 1.86, 2.04);
  art += line(
    "M959 -216 L948 -60 M719 -55 L704 -38 M818 -3L989 -25",
    1,
    "#585858"
  );
  art += path(
    "M170 -24 L227 -55 Q249 -65 271 -52 L232 -15 L185 -16Z M244 -15 L279 -47 L310 -35 V-15Z",
    glass
  );

  for (const [x, w] of short
    ? [
        [332, 38],
        [388, 42],
        [460, 43],
        [521, 41],
        [587, 40],
        [649, 39],
      ]
    : [
        [326, 33],
        [373, 39],
        [440, 40],
        [509, 39],
        [559, 37],
        [607, 37],
        [655, 36],
      ])
    art += box(x, -40, w, 26, 4, pane, "#444");
  art += line(
    "M236 -15 L277 -52 L318 -40 V34 Q318 41 312 41 H242 Q236 41 236 32Z M323 -49 V42 M548 -50 V42 H646 V-49 M178 -25 L169 38 M66 -2 L64 37 M123 33 H145 M204 35 H222 M230 -2 h11 M468 -7 h10 M485 38h24",
    1,
    "#888"
  );
  art += line("M66 39 Q155 46 241 45 H626", 1.7, "#aaa");
  art += lettering(soundsType, reverse ? 257 : 111, -1, reverse, 0.43, 0.44);

  return art;
}

function kingAir(reverse: boolean) {
  let art = path("M224 -89 Q290 -44 339 84 H919 L913 -26 L723 -58Z", "#686868");
  art += path("M561 -69L751 -84 L836 -214 H985 L904 -29 L741 -53Z", "#eee");
  art += line(
    "M819 -50L912 -201 M748 -77L840 -201 M883 -62L945 -196 M717 -46L875 -30 M643 21L836 -16",
    1.2,
    "#909090"
  );
  art += path(
    "M132 -24 L186 -64 L202 -58 L164 -22Z M173 -21L201 -55L202 -22Z",
    glass
  );
  art += box(210, -51, 39, 29, 9, glass, "#555");

  for (const x of [310, 348, 386, 424, 462, 596]) {
    const [rx, ry] = x === 596 ? [16, 11] : [14, 14];
    art += `<ellipse cx="${x}" cy="-36" rx="${rx}" ry="${ry}" fill="${pane}" stroke="#aaa" stroke-width="1.4"/>`;
  }

  art += line(
    "M24 -7 V49 M111 -13V54 M259 -57 V57 M284 -33 V56 M499 -61 H556 V45 H499 Z M518 -7h12 M704 -41V10",
    1,
    "#888"
  );

  for (let x = 81; x < 101; x += 4) art += line(`M${x} 17l-2 18`, 1.6, "#666");
  art += lettering(lifeMark, reverse ? 603 : 389, -28, reverse, 1.21, 1.12);
  // Rotate the dark fin logo with the leading edge.
  const tail = lifeMark.replace('fill="white"', 'fill="#414141"');
  art +=
    '<g transform="translate(840 -121) rotate(-49)">' +
    lettering(tail, reverse ? 65 : -65, -23, reverse, 0.74) +
    "</g>";
  // Nacelle paint uses the empty strip above the nose.
  art += path("M0 -226 H270 V-98 H0Z", "#686868");
  art += line(
    "M61 -200V-118 M118 -199V-110 M166 -186 L190 -119 M205 -164 L241 -151",
    1,
    "#868686"
  );
  art += title("accuro", 126, -145, 14, reverse, "#eee");
  art += line("M109 -141H143", 0.8, "#ddd");

  return art;
}

function registeredPaint(id: DesignId, art: string, reverse: boolean) {
  const codes = registrations[id];

  if (!codes) return art;

  const strips = codes.map((code, i) => {
    const { start, end, dx, dy } = registrationPanel(id, i)!;

    const label =
      id === "kingAir"
        ? caption(code, 782, -24, 20, reverse, "white")
        : lettering(
            '<text font-size="31" font-weight="bold" font-family="Arial, Helvetica, sans-serif" text-anchor="middle" fill="white">' +
              code.slice(3) +
              "</text>",
            704,
            30,
            reverse
          );

    // Repeat just the aft fuselage strip, with a small border for filtering.
    return `<svg x="${start + dx - 3}" y="${-dy - 81}" width="${end - start + 6}" height="151" viewBox="${start - 3} -81 ${end - start + 6} 151" overflow="hidden">${art}${label}</svg>`;
  });

  return art + strips.join("");
}

// Side elevations share the same nose, keel and rotor stations as the meshes.
function ec130(reverse: boolean) {
  let art = path("M-2 -248H1005V100H-2Z", "#e5e5e5");
  art += path(
    "M-2 94 Q170 53 274 22 L371 -18 L789 -25 Q850 -32 866 -99 L979 -133 L1001 -244 H-2Z",
    "#777"
  );
  art += path(
    "M111 81 Q234 24 292 9 L441 -29 L802 -41 Q840 -47 877 -116 Q923 -150 996 -148 V-132 Q891 -129 870 -77 Q845 -33 802 -26 L422 -13 Q243 23 111 81Z",
    "#444"
  );
  art += path(
    "M155 65 L349 -19 L293 -59 L241 -76 Q318 -72 386 -30 L317 -7 L823 -41 Q838 -41 873 -104 Q910 -157 988 -154 L984 -146 Q914 -151 872 -90 Q844 -30 818 -30 L371 -9Z",
    "#aaa"
  );
  art += path("M163 -72 Q269 -83 347 -48 L333 -40 L243 -69Z", "#fafafa");
  art += path(
    "M0 46 L70 36 L107 -58 L59 -40 L-4 -2Z M-5 50 L67 42 L58 82 H-5Z",
    glass
  );
  art += path(
    "M86 28 L121 -48 Q124 -53 136 -53 H166 L154 17Z M165 12 L180 -53 Q239 -55 249 -39 L247 -20 Q214 -1 165 12Z",
    glass
  );
  art += line(
    "M72 74 L113 -57 Q122 -67 154 -64 L265 -56 L244 62 L69 74 L79 32 L161 20 L259 -23 M259 -23 L354 -21 L354 36 L324 57 L245 61 M384 -28 V54",
    1.6,
    "#373737"
  );
  art += line("M190 4 h13 M285 -9 h10 M385 -78 v31", 2.5, "#f1f1f1");
  art += box(407, -13, 39, 47, 4, "#393939", "#999");

  for (let i = 0; i < 9; i++)
    art += line(`M411 ${-8 + 4.5 * i}h31`, 1.5, "#bbb");
  art += title("IWN", 295, -82, 24, reverse, "#fff");
  art += path("M842 -83 Q885 -185 938 -209 H1000 V-182 L914 -169Z", "#383838");
  art += line(
    "M468 -16 H765 M553 -11 l-8 24 M728 -23l-7 14 M903 -175 L974 -182",
    1,
    "#aaa"
  );

  return art;
}

// https://www.westpac.co.nz/assets/About-us/media-releases/images/rescue__ResizedImageWzE4OCwxODVd.png
// The supplied 188 x 185 badge has red and charcoal ink on opaque white.
// Recover coverage from green for the whole badge and red minus green
// for just the W. Both masks print white on the aircraft.
const westpacSource = readFileSync(
  "scripts/flights/westpac-rescue.png"
).toString("base64");

function westpacMarks(reverse: boolean) {
  const side = reverse ? "right" : "left";

  function stamp(name: string, alpha: string) {
    const id = `westpac-${name}-${side}`;

    return `<filter id="${id}" color-interpolation-filters="sRGB">
      <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  ${alpha}"/>
    </filter>
    <image width="188" height="185" filter="url(#${id})" xlink:href="data:image/png;base64,${westpacSource}"/>`;
  }

  const badge = stamp("rescue", "0 -1.34 0 1.34 0");
  const w = stamp("w", "1.34 -1.34 0 0 0");

  return (
    lettering(badge, reverse ? 405 : 297, -37, reverse, 108 / 188) +
    lettering(w, 890, -188, false, 64 / 188)
  );
}

function lifeFlight(reverse: boolean) {
  let art = path("M-5 -246H1005V94H-5Z", "#999");
  // Pale engine covers and the dark top edge of the boom and fin.
  art += path(
    "M21 -53Q161 -92 254 -78L383 -60 Q461 -49 523 -3 L547 -58 L518 -186 H21Z",
    "#dfdfdf"
  );
  art += path(
    "M522 -69 L790 -52 L820 -58 L923 -219 H899 L799 -80 L527 -91Z",
    "#303030"
  );
  art += line(
    "M512 -42 L558 -44 L784 -35 M554 -63 L551 -37 M780 -50 L779 -35 M840 -52 L872 -8 L932 -4 L963 -28",
    1.4,
    "#666"
  );
  art += path(
    "M-5 1 L-5 -94 L147 -78 L123 -53 L78 0Z M-3 8 L73 6 Q83 31 114 49 L71 65 L-3 45Z",
    glass
  );
  art += path(
    "M88 3 Q83 2 89 -7 L123 -51 Q128 -60 143 -56 Q150 -54 150 -46 V-2Z M160 -1 L160 -48 Q160 -57 168 -57 L238 -51 Q246 -50 246 -44 V-4Z",
    glass
  );
  art += box(274, -46, 54, 40, 4, glass, "#222");
  art += path("M346 -44 L392 -37 L379 -8 H346Z", glass);
  art += line(
    "M0 4Q28 7 75 1 M62 3L115 -61 L157 -64 L257 -56 L256 54 L127 54 L70 10 M155 -55 V1 M84 1L151 -2 M263 60V-56L409 -42 L387 57Z M436 -32 L420 60",
    1.4,
    "#383838"
  );
  art += line("M99 33L120 50H247 M261 -1H274 M240 2H251", 1.8, "#eee");

  art += lettering(lifeMark, reverse ? 245 : 122, -4, reverse, 0.7, 0.65);
  art += caption("RESCUE", 371, -77, 26, reverse, "#232323");
  art += caption("IXS", 286, -80, 17, reverse, "#dfdf33");
  art += box(195, -80, 23, 9, 2, "#333", "#bbb");
  art += line(
    "M298 -117V-74 M343 -120 V-72 M446 -99L441 -42 M636 -54H668 M947 -184L932 -131",
    1.1,
    "#666"
  );

  for (let i = 0; i < 4; i++)
    art += line(`M${453 + i * 6} -89 l-3 24`, 2.7, "#363636");
  art += westpacMarks(reverse);
  art += caption("H145", 946, -186, 10, reverse, "white");
  art += caption("Life Flight", 907, 23, 9, reverse, "#fff");

  return art;
}

// ZK-WAC and ZK-EKE. Mirror the lettering independently of the fin,
// the aircraft in the club roundel and the shark's teeth.
// Keep the same window pillars and doors on the club and neutral Cessnas.
function cessnaCabin() {
  let art = "";
  art += path(
    "M154 -39L212 -82L238 -83L223 -39Z M233 -30L246 -78Q249 -83 260 -82L330 -82Q337 -82 337 -75V-28Z M350 -27V-78H398Q419 -74 429 -35L423 -26Z M442 -27L429 -72Q489 -56 520 -36L522 -29Z",
    glass
  );
  art += line(
    "M158 -47L158 38M223 -37L240 -86H344V40Q344 47 334 47H240L224 36Z M354 5H414V36H354Z",
    1.1,
    "#888"
  );
  art += line("M315 -16H331", 3, "#151515");

  art += line(
    "M45 -18H156M67 -18v-9h36v9 M364 16h9 M353 33h4 M406 33h4 M238 22h-9 M236 -14h-8",
    1.3,
    "#818181"
  );

  return art;
}

function cessnaTrim() {
  return (
    path(
      "M35 -14 Q310 28 583 -9 L947 -53 Q667 -10 522 4 Q279 28 37 -2Z M809 -51L901 -176H974L887 -81Z",
      "#464646"
    ) +
    path(
      "M43 4Q340 43 685 -12Q342 52 51 11Z M873 -80 L945 -175H985L967 -154Z",
      "#979797"
    ) +
    line(
      "M943 -188L961 -43 M815 -63H997 M517 -49V37 M704 -44V17",
      1.1,
      "#adadad"
    )
  );
}

// PA-28-181 three-view, Pilot's Operating Handbook VB-1563, section 1.
function cherokee() {
  let art = path(
    "M45 -4 Q314 26 568 0 L987 -46 Q470 42 46 9Z M785 -68Q907 -99 941 -148H1000V-109Z",
    "#484848"
  );

  art += path(
    "M52 15Q350 42 606 4Q348 53 56 22Z M764 -57L985 -92V-82Z",
    "#8a8a8a"
  );
  art += line(
    "M189 -51V53M60 -23H182M90 -23V-32H140V-23 M292 -84Q269 -68 249 -29V28Q249 38 259 38H362V-84Z M535 -23H614V28H535Z M878 -143L911 -20 M654 -47V37",
    1.3,
    "#888"
  );
  art += path(
    "M190 -41Q245 -110 293 -93L247 -34L193 -35Z M258 -25L288 -75Q291 -79 298 -79H345Q352 -79 352 -71V-23Q352 -18 346 -18H264Q255 -18 258 -25Z M366 -19V-76Q366 -79 371 -79H408Q431 -79 445 -32Q448 -19 441 -19Z M462 -22L443 -70Q497 -58 537 -31Q541 -24 533 -22Z",
    glass
  );
  art += line(
    "M273 -20V-36H304V-20 M541 -4h11 M172 -32v13 M168 -32v13 M164 -32v13",
    1.5,
    "#a2a2a2"
  );
  art += line("M329 -9H347", 3, "#353535");

  return art;
}

function aeroClub(high: boolean, reverse: boolean) {
  const ink = "#151515";

  let art = path(
    high
      ? "M775 90L812 -72L870 -204H1020V90Z"
      : "M687 90L799 -80L867 -232H1020V90Z",
    ink
  );

  const cx = high ? 897 : 906,
    cy = high ? -104 : -116;

  art += line(
    high
      ? "M953 -184L962 -42 M801 -61L975 -61"
      : "M967 -218L905 -12 M843 -143H986",
    1.4,
    "#505050"
  );

  const orbit =
    '<ellipse rx="58" ry="32" transform="rotate(-19)" stroke="#eee" stroke-width="2.5" fill="none"/>';

  const aeroplane = path(
    "M49 -29l-10 -4 2 -3 10 2 2 -11 3 -2 1 12 7 -3 -6 8 8 7 -3 2 -10 -6 -5 7 -3 -1Z",
    "#fff"
  );

  art += lettering(orbit + aeroplane, cx, cy, reverse, high ? 0.94 : 1);

  for (const [i, label] of ["Wellington", "Aero", "Club"].entries())
    art += caption(label, cx, cy - 11 + i * 14, 15, reverse, "#fff");

  if (high) {
    art += path(
      "M27 -47L198 -48Q305 -6 557 -4Q308 4 33 -25Z M39 -20L183 -12L165 -5L292 2L279 7Q398 14 526 8Q393 23 220 14L233 8L102 3L115 -3L42 -7Z",
      ink
    );
    art += path(
      "M45 -1L92 4L79 9L209 17L192 21Q325 29 465 21Q325 37 153 26L172 21L51 16Z",
      "#666"
    );
    art += cessnaCabin();
    art += title("EKE", 618, 9, 51, reverse, ink);
  } else {
    art += path(
      "M178 -30Q240 -107 273 -96L270 -41Q237 -24 178 -30Z M283 -31L284 -78Q284 -91 302 -91H322Q344 -89 344 -77V-31Z M356 -87L481 -43Q415 -22 356 -34Z",
      glass
    );
    art += line(
      "M273 -38L277 -88Q282 -99 328 -96L352 -88V43H278Z M64 -10H160L170 33M99 -30V-19H133V-30Z",
      1.2,
      "#777"
    );
    art += title("WAC", 561, 14, 46, reverse, ink);
    art += path("M49 1Q79 -26 162 -6Q112 -5 79 28Q54 33 49 1Z", ink);
    art += path("M61 18Q74 10 103 9L78 25Z", "#666");

    for (let i = 0; i < 10; i++) {
      const x = 54 + i * 9,
        y = -13 + 0.003 * (x - 101) ** 2;

      art += path(`M${x} ${y}l5 ${10 - i * 0.58} 4 -${10 - i * 0.58}Z`, "#fff");

      if (i < 7)
        art += path(`M${x} ${24 - Math.abs(x - 72) * 0.51}l3 -8 6 7Z`, "#fff");
    }

    art += path("M61 -25Q74 -34 90 -17Q73 -20 61 -25Z", ink);
    art += line("M66 -25L78 -23", 2.5, "#eee");
  }

  return art;
}

// Unlettered panels share one side. Match the glass to each cabin's
// actual beam, roof, cockpit station and number of passenger windows.
function visitorPaint(id: VisitorId) {
  const { family: f } = visitors[id];

  const row = (
    start: number,
    end: number,
    y: number,
    h: number,
    count: number,
    ratio = 0.72
  ) => {
    if (!count) return "";
    const pitch = (end - start) / count;

    return Array.from({ length: count }, (_, i) =>
      box(
        start + pitch * i,
        y,
        pitch * ratio,
        h,
        Math.min(h, pitch) * 0.24,
        pane,
        "#333"
      )
    ).join("");
  };

  const seam = (d: string) => line(d, 1.65, "#949494");
  const trim = (d: string) => path(d, "#4a4a4a");
  const pin = (d: string) => line(d, 3, "#888");
  const handle = (x: number, y: number) => line(`M${x} ${y}h14`, 4, "#555");

  // Each path uses the same stations as the corresponding profile.
  // Leave a white roof between the windshield and the side windows.
  switch (f) {
    case "rotor": {
      const compact = id === "H500";

      return (
        path(
          "M-8 2V-110H153L94 -8Q63 4 -8 2Z M7 14L86 3L73 52H12Z M102 -6L148 -61Q151 -66 161 -66H202V-6Z",
          glass
        ) +
        (compact
          ? box(219, -58, 75, 66, 9, glass)
          : box(222, -57, 78, 61, 6, glass) + box(317, -57, 67, 61, 6, glass)) +
        seam(
          compact
            ? "M87 32L137 -72H211V52H104Z M216 -62H303V49H216Z"
            : "M88 33L143 -73H211V60H105Z M214 -66H401V59H214Z M308 -65V59 M412 -64L441 35"
        ) +
        trim(
          compact
            ? "M73 27L340 12L385 19L113 43Z"
            : "M78 22Q268 40 430 7L581 -53Q480 3 392 23L94 38Z"
        ) +
        handle(176, 6) +
        handle(228, 13)
      );
    }

    case "glider":
      return (
        path("M51 -28Q113 -114 296 -79L344 -29Q204 1 57 -12Z", glass) +
        seam("M54 -12Q194 4 347 -29L362 -79M398 -62L375 40M897 -188L916 -10") +
        trim("M0 9Q200 35 427 5Q235 44 0 15Z M877 -128L995 -159V-120Z")
      );
    case "transport":
      return (
        path(
          "M40 -9L74 -49H91L77 -13Z M84 -13L99 -51H118V-13Z M126 -15V-48H150V-17Z M42 2H72L62 24H48Z",
          glass
        ) +
        box(164, -39, 47, 90, 4, "#eee") +
        box(175, -23, 23, 23, 11, glass) +
        row(239, 543, -15, 13, 4, 0.17) +
        seam(
          "M53 -12V50 M233 -76V61 M582 -65V60 M605 46L846 -53 M905 -289L908 -72 M288 21H572"
        ) +
        trim("M-2 -13L50 -9L50 26L-2 33Z M791 -171L955 -194L952 -167Z")
      );
    case "business": {
      const n = id === "C510" ? 3 : id === "C25B" ? 6 : 8;

      return (
        path(
          "M148 -28L214 -87H235L200 -26Z M212 -25L238 -66L257 -53L244 -28Z",
          glass
        ) +
        box(268, -52, 69, 107, 6, "#eee") +
        handle(277, -8) +
        row(358, 579, -41, 21, n, n === 3 ? 0.48 : 0.63) +
        trim(
          "M62 16Q497 52 810 -68Q523 61 62 24Z M738 -103L991 -192L973 -161Z"
        ) +
        pin("M221 37Q494 61 717 -27") +
        seam("M115 -31V51 M885 -130L889 -69 M931 -187L860 -66")
      );
    }

    case "airliner": {
      const n = id === "B789" ? 54 : id === "P8" ? 3 : 44;

      let art = path(
        "M24 -9L54 -34H64L55 -9Z M61 -9L70 -34L84 -31L87 -10Z M93 -11L90 -30L108 -21L103 -13Z",
        glass
      );

      for (const [start, end, k] of [
        [134, 308, 0.26],
        [346, 572, 0.35],
        [618, 812, 0.39],
      ]) {
        art += row(
          start,
          end,
          -13,
          10,
          Math.max(1, Math.round(n * k)),
          n === 3 ? 0.055 : 0.55
        );
      }

      for (const x of [110, 314, 583, 820]) {
        art +=
          box(x, -25, 18, 43, 3, "#e7e7e7", "#777") +
          box(x + 6, -12, 6, 8, 2, glass);
      }

      return (
        art +
        seam(
          "M39 -22V36 M153 17H201V42H153Z M694 13H742V34H694Z M968 -185L920 -37 M831 -67H968"
        )
      );
    }

    case "commuter": {
      const n = id === "BE9L" ? 5 : id === "SF34" ? 12 : 8;

      return (
        path("M95 -5L154 -52H177L160 -9Z M168 -9L185 -51H210L215 -12Z", glass) +
        row(268, 659, -37, 26, n, 0.55) +
        seam(
          "M62 -5V62 M222 -49H258V55H222Z M703 -31H785V23H703Z M973 -219L890 -60 M462 -67V62"
        ) +
        trim(
          "M19 28Q394 47 857 -21Q578 41 34 41Z M733 -80L989 -205L972 -151Z"
        ) +
        pin("M309 40L750 1") +
        handle(228, 7)
      );
    }

    case "biplane":
      return (
        seam(
          "M140 -45V60 M187 -40V66 M252 -38V46H372V-39 M409 -39V41H513V-40 M895 -154V-12"
        ) +
        trim(
          "M34 -23H185V37H36Z M177 7L866 -20L520 7L184 18Z M877 -116L1002 -106V-86Z"
        )
      );
    case "crop":
      return (
        path(
          "M162 -44L233 -119H255L223 -45Z M231 -44L259 -105H327V-44Z",
          glass
        ) +
        seam(
          "M150 -52V40 M223 -50V34H344V-106 M441 -71H574V29H441Z M931 -242V-39 M176 11H438"
        ) +
        box(460, -57, 52, 29, 7, glass) +
        trim("M42 -24L428 -16L797 -61L439 -31L42 -34Z M840 -162H982V-133H834Z")
      );
    case "boat":
      return (
        path(
          "M137 -38Q189 -125 308 -99L303 -26Q216 -10 137 -38Z M321 -61L366 -41L321 -33Z",
          glass
        ) +
        seam("M131 -29L199 5H311V-91 M920 -177L847 -11 M72 39L429 54") +
        trim("M0 19Q250 66 525 2Q259 79 0 27Z M738 -54L980 -172L963 -129Z")
      );
    case "tandem":
      return (
        path(
          "M235 -48Q266 -99 378 -112L361 -52Z M374 -52L393 -135H528L505 -53Z M518 -54L541 -106L642 -52Z",
          glass
        ) +
        seam(
          "M139 -46V60 M226 -48L638 -48 M336 -47V45 M522 -52V28 M880 -201L918 -24"
        ) +
        trim("M41 -16L463 -26L807 -14L469 -8L40 -4Z M818 -136L941 -187V-142Z")
      );
    case "trainerJet":
      return (
        path(
          "M146 -42Q190 -148 255 -125L231 -46Z M246 -49L269 -135Q320 -134 436 -69L438 -61Z",
          glass
        ) +
        seam("M122 -41V45 M242 -44L432 -59 M903 -187L881 -47 M552 -64V54") +
        trim("M-2 -11L112 -29V36H0Z M794 -106L949 -159L944 -128Z")
      );
    case "sport":
    case "twin": {
      if (id === "PA31")
        return (
          path(
            "M198 -31L291 -93H312L269 -26Z M281 -25L325 -83H374V-19Z",
            glass
          ) +
          row(391, 557, -57, 38, 3, 0.74) +
          seam("M273 -23V38H381V-18 M921 -172L935 -12") +
          trim("M47 4Q330 33 834 -20Q480 39 89 19Z M811 -43L975 -147V-116Z")
        );
      const twin = f === "twin";

      return (
        path(
          twin
            ? "M216 -33Q264 -112 378 -108L371 -19Q274 -10 216 -33Z M387 -18L396 -103Q496 -95 522 -41L512 -28Z"
            : "M149 -27Q202 -110 325 -98L313 -13Q201 -2 149 -27Z M329 -14L341 -112Q468 -97 478 -51L449 -25Z",
          glass
        ) +
        seam(
          twin
            ? "M198 -28Q308 -1 527 -29 M328 -11V47H408V-10 M950 -170L932 -14"
            : "M120 -30V66 M149 -21Q215 7 454 -21 M303 -10V51H397V-17 M947 -160L936 -17"
        ) +
        trim("M34 12Q295 57 676 -11Q414 57 92 37Z M799 -33L995 -145V-101Z") +
        pin("M128 47Q330 62 545 16")
      );
    }

    case "utility":
      return (
        path(
          "M186 -22L266 -106H291L242 -18Z M251 -13L294 -74H331V-10Z",
          glass
        ) +
        row(350, 622, -66, 56, 4, 0.83) +
        seam(
          "M182 -35V80 M239 -19V67H342V-79 M352 -76V69H540V-76Z M651 -84V60 M958 -262L905 -70"
        ) +
        trim(
          "M44 -1Q364 54 866 -51Q439 63 101 21Z M798 -107L991 -230L981 -180Z"
        ) +
        handle(308, 0)
      );
    case "high":
      return (
        path(
          "M155 -39L232 -98H259L218 -33Z M230 -23L275 -91H350L341 -21Z M358 -25L366 -90Q420 -82 454 -41L446 -27Z",
          glass
        ) +
        trim(
          "M48 -15Q285 32 754 -24Q396 40 90 6Z M697 -41L965 -187L969 -149Z"
        ) +
        pin("M102 16Q332 43 611 -1") +
        seam(
          "M161 -42V41 M222 -24L251 -96H354V39Q350 54 341 54H248L224 36Z M917 -186L906 -34"
        ) +
        handle(312, -11)
      );
    case "low":
      return (
        path(
          "M185 -37Q248 -108 292 -117L251 -37Z M264 -33L303 -95H390L377 -29Z M393 -28L410 -91Q470 -88 502 -54L490 -33Z",
          glass
        ) +
        trim(
          "M39 -16Q299 41 758 -39Q543 29 137 11Z M755 -50L998 -220L978 -166Z"
        ) +
        pin("M160 21Q405 46 650 -10") +
        seam(
          "M169 -47V48 M254 -31L284 -102H398L378 41H264Z M505 -27H579V32H505Z M938 -205L910 -56"
        ) +
        handle(349, -14)
      );
  }
}

const rows = paintIds
  .map((id) =>
    (symmetricPaint(id) ? [false] : [false, true])
      .map((reverse) => {
        const art = isVisitor(id)
          ? visitorPaint(id)
          : id === "cessna"
            ? cessnaCabin() + cessnaTrim()
            : id === "cherokee"
              ? cherokee()
              : id === "skyhawk" || id === "tomahawk"
                ? aeroClub(id === "skyhawk", reverse)
                : id === "caravan" || id === "C208"
                  ? caravan(reverse, id === "C208")
                  : id === "kingAir"
                    ? kingAir(reverse)
                    : id === "iwn"
                      ? ec130(reverse)
                      : id === "rescue"
                        ? lifeFlight(reverse)
                        : airliner(id, reverse);

        const { x, y, scale } = paintPanel(id, reverse);

        return `<svg x="${x}" y="${y}" width="${1000 * scale}" height="${paintAtlas.rowHeight * scale}" viewBox="0 -246 1000 ${paintAtlas.rowHeight}" overflow="hidden"><rect x="0" y="-246" width="1000" height="${paintAtlas.rowHeight}" fill="#f3f3f3"/>${registeredPaint(id, art, reverse)}</svg>`;
      })
      .join("")
  )
  .join("");

const { width, height } = paintAtlas;
const svg = `<svg xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">${rows}</svg>`;

mkdirSync("public/aircraft", { recursive: true });

sharp(Buffer.from(svg), { density: 144 })
  .resize(width, height)
  .removeAlpha()
  .png({ compressionLevel: 9 })
  .toFile("public/aircraft/paint.png")
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });

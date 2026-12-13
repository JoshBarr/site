// npm run build:assets -- aircraft
// Two sides per design, painted in nose-to-tail coordinates. Red stores
// greyscale paint, excess green the window lighting mask, excess blue glass.
// A lower blue value encodes the photo registration in browser previews.
import sharp from "sharp";
import { mkdirSync, readFileSync } from "node:fs";
import {
  designIds,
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

function caravan(reverse: boolean) {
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

  for (const [x, w] of [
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
  art += caption("IXS", 286, -80, 17, reverse);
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

const rows = designIds
  .map((id) =>
    [false, true]
      .map((reverse) => {
        const art =
          id === "caravan"
            ? caravan(reverse)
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

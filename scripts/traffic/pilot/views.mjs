const shots = [
  [
    "bridge-hawkestone",
    "Hawkestone Street",
    [1748565, 5429161, 68, 1748618, 5429220, 28],
  ],
  [
    "bridge-molesworth",
    "Molesworth and Murphy",
    [1748807, 5429476, 78, 1748901, 5429527, 23],
  ],
  [
    "bridge-clifton",
    "Clifton Terrace and Everton Terrace",
    [1748466, 5428100, 119, 1748451, 5428126, 48],
  ],
  [
    "bridge-terrace",
    "The Terrace and Boulcott Street",
    [1748522, 5427979, 93, 1748510, 5427986, 48],
  ],
  [
    "bridge-everton",
    "Everton Terrace and Kumutoto Lane",
    [1748476, 5428030, 93, 1748467, 5428057, 46],
  ],
  [
    "bridge-helston",
    "Helston Road",
    [1751544, 5435071, 186, 1751580, 5435134, 169],
  ],
  [
    "bridge-ghuznee",
    "Ghuznee Street",
    [1748306, 5427258, 54, 1748352, 5427312, 24],
  ],
  [
    "bridge-westchester",
    "Westchester Drive",
    [1751855, 5437168, 111, 1751900, 5437234, 87],
  ],
  [
    "bridge-kenepuru",
    "Kenepuru Link Road",
    [1754374, 5442946, 93, 1754477, 5442919, 48],
  ],
  ["bridge-box", "Box Hill", [1749930, 5432461, 192, 1749978, 5432421, 170]],
  [
    "bridge-rangoon",
    "Rangoon Street",
    [1750497, 5433069, 220, 1750537, 5433112, 191],
  ],
  [
    "bridge-broderick",
    "Broderick Road",
    [1751228, 5434695, 204, 1751238, 5434762, 168],
  ],
  [
    "bridge-takapu",
    "Takapu Road",
    [1753321, 5439097, 87, 1753352, 5439032, 54],
  ],
  [
    "bridge-mclellan",
    "McLellan Street",
    [1753374, 5441602, 47, 1753361, 5441660, 22],
  ],
  [
    "upland-crossing",
    "Glenmore Street · Across the valley",
    [1747212.7, 5427928, 146, 1747224.4, 5427885.8, 134.2],
    "2026-12-23T05:20:00.000Z",
  ],
  [
    "upland-viaduct",
    "Kelburn Viaduct · Upland Road",
    [1747228.64, 5427990.41, 203.61, 1747223.4, 5427892.15, 139.22],
    "2026-12-23T05:20:00.000Z",
  ],
  [
    "upland-east",
    "Upland Road · Side street",
    [1747241, 5427905, 162, 1747266, 5427896, 145],
  ],
  [
    "upland-west",
    "Kelburn Viaduct · Roundabout",
    [1747192, 5427894, 186, 1747182, 5427875, 145],
  ],
  [
    "upland-below",
    "Glenmore Street · Under the viaduct",
    [1747228, 5427914, 133, 1747224, 5427886, 130],
  ],
  [
    "join-northland-lower",
    "Northland · Lower junction",
    [1747778, 5428842, 224, 1747764, 5428824, 210],
    "2026-12-23T04:50:00.000Z",
  ],
  [
    "join-northland-upper",
    "Northland · Upper junction",
    [1747748, 5428806, 230.5, 1747733, 5428794, 215],
    "2026-12-23T04:50:00.000Z",
  ],
  [
    "join-northland",
    "Northland · Side street at the give-way line",
    [1747779.26, 5428835.82, 255.56, 1747732.69, 5428785.02, 214.22],
  ],
  [
    "join-denbigh",
    "Denbigh Way · Sloping approach",
    [1747821, 5430009, 199, 1747840, 5430019, 183.5],
  ],
  [
    "join-flint",
    "Flint Way · Footpath at the give-way line",
    [1747514, 5429161, 304, 1747523, 5429183, 291],
  ],
  [
    "join-stratford",
    "Stratford Way · Bend across a tile edge",
    [1747626, 5430006, 168, 1747649, 5429993, 153],
  ],
  [
    "shelter-courtenay",
    "Te Aro · Courtenay Place shelters",
    [1749267.61, 5427094.02, 6.23, 1749265.86, 5427101.89, 4.98],
  ],
  [
    "shelter-alexandra",
    "Mount Victoria · Alexandra Road timber shelter",
    [1750350.53, 5426684.31, 193.86, 1750346.68, 5426691.39, 192.61],
  ],
  [
    "shelter-poster",
    "Wellington · Poster shelter",
    [1749455.14, 5427262.59, 5.74, 1749454.55, 5427270.63, 4.49],
  ],
  [
    "detail-owen",
    "Newtown · Owen Street frontages",
    [1749344, 5425113, 45, 1749321, 5425092, 32],
  ],
  [
    "detail-broadway",
    "Miramar · Broadway crossing",
    [1752140, 5423544, 10, 1752172, 5423556, 6],
  ],
  [
    "detail-riddiford",
    "Newtown · Riddiford Street",
    [1748973, 5424937, 39, 1748982, 5424902, 26],
  ],
  [
    "detail-brooklyn",
    "Brooklyn · St Louis Place",
    [1747104, 5425100, 261, 1747074, 5425125, 228],
  ],
  [
    "detail-karori",
    "Karori · Ruth Grove",
    [1744468, 5427222, 230, 1744446, 5427195, 195],
  ],
  [
    "detail-tawa",
    "Tawa · Main Road",
    [1753527, 5442179, 84, 1753488, 5442223, 27],
  ],
  [
    "city-tawa",
    "Tawa · Main Road roundabout",
    [1753527, 5442179, 84, 1753488, 5442223, 27],
  ],
  [
    "city-karori",
    "Karori · Ruth Grove",
    [1744468, 5427222, 230, 1744446, 5427195, 195],
  ],
  [
    "city-miramar",
    "Miramar · Broadway",
    [1751874, 5423551, 7.3, 1751914, 5423550, 4],
  ],
  [
    "city-brooklyn",
    "Brooklyn · St Louis Place",
    [1747104, 5425100, 261, 1747074, 5425125, 228],
  ],
  [
    "city-cuba",
    "Te Aro · Cuba Street",
    [1748461, 5426652, 85, 1748464, 5426679, 24],
  ],
  [
    "city-porirua",
    "Porirua · Outside WCC",
    [1755804, 5445669, 85, 1755440, 5445515, 22],
  ],
  [
    "city-hutt",
    "Hutt Valley · Outside WCC",
    [1759250, 5436550, 175, 1758950, 5437120, 22],
  ],
  [
    "inglis-crossing",
    "Ludlam Street · Inglis Street",
    [1753366, 5423653, 34, 1753333, 5423631, 6],
  ],
  [
    "inglis-approach",
    "Ludlam Street · Approaching Inglis",
    [1753314, 5423640, 9.3, 1753343, 5423628, 6],
  ],
  [
    "bolton-above",
    "Bolton Street · Over the motorway",
    [1748555, 5428590, 71, 1748524, 5428632, 42],
  ],
  [
    "bolton-deck",
    "Bolton Street · Looking downhill",
    [1748509, 5428626, 48.8, 1748554, 5428650, 36],
  ],
  [
    "bolton-below",
    "Bolton Street · Motorway below",
    [1748525, 5428599, 32, 1748522, 5428633, 37],
  ],
  [
    "owen-corner",
    "Owen Street · Somerset Avenue",
    [1749346, 5425144, 42, 1749333, 5425127, 33],
  ],
  [
    "owen-footpath",
    "Owen Street · On foot",
    [1749333, 5425118, 35.1, 1749339, 5425082, 34],
  ],
  [
    "owen-high",
    "Owen Street · Junction from above",
    [1749376, 5425161, 78, 1749330, 5425127, 33],
  ],
  [
    "owen-far",
    "Owen Street · Distant mesh",
    [1749450, 5425160, 206, 1749330, 5425127, 33],
  ],
  [
    "cabot-end",
    "Cabot Place · Hammerhead",
    [1747517, 5423975, 220, 1747509, 5423944, 189],
  ],
  [
    "cabot-street",
    "Cabot Place · Uphill",
    [1747510, 5423973, 190, 1747510, 5423943, 189],
  ],
  [
    "easdale-end",
    "Easdale Street · Turning head",
    [1748431, 5428650, 66, 1748415, 5428673, 45],
  ],
  [
    "easdale-street",
    "Easdale Street · Hillside",
    [1748467, 5428637, 50, 1748433, 5428649, 44],
  ],
  [
    "ludlam-edge",
    "Ludlam Street · By the kerb",
    [1753250, 5423650, 10.1, 1753283, 5423647, 7],
  ],
  [
    "ludlam-high",
    "Ludlam Street · Block from above",
    [1753242, 5423704, 57, 1753271, 5423648, 7],
  ],
];

export const streetViews = shots.map(([name, label, cam, time]) => ({
  name,
  label,
  query:
    "cam=" +
    cam.join(",") +
    (time
      ? `&t=${time}&cloud=0&rain=0&freeze`
      : "&t=2026-11-09T20:45:00Z&cloud=0&rain=0&vis=30000&freeze&wind=8,340"),
}));

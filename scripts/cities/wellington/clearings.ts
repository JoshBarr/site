// Pier furniture and the paved margins of the lagoon can resemble low scrub.
// Metres east, north and radius relative to the waterfront origin.
export const clearings = [
  // City to Sea deck and the paved approaches across Civic Square.
  [-76, -326, 13],
  [-95, -340, 12],
  [-108, -356, 15],
  [-130, -345, 15],
  [-160, -344, 22],
  [-187, -337, 19],
  [-209, -349, 15],
  [71, -386, 52],
  [63, -320, 26],
  [81, -437, 17],
  [91, -449, 11],
  [90, -465, 13],
  [116, -465, 18],
  // Te Papa Lagoon and its paved rim. Follow the bend around the
  // pavilion so the bush on the Bush City bank stays in place.
  [188, -483, 14],
  [211, -483, 13],
  [228, -473, 10],
  [241, -463, 9],
  [256, -445, 18],
  [244, -432, 10],
  [279, -438, 17],
  [292, -430, 12],
  [72, 49, 54],
  [-55, 93, 24],
  [177, 403, 45],
  [165, 474, 40],
  [284, 458, 48],
  [265, 536, 44],
  [254, 604, 37],
];

// Bed and paving exclusions, east and south.
export const parkClearings = [
  [340, 523, 20],
  [361, 550, 30],
  [440, 714, 25],
  [417, 546, 29],
  [476, 549, 26],
  [354, 576, 20],
  [391, 573, 32],
  [367, 601, 34],
  [357, 647, 31],
  [410, 660, 53],
  [461, 640, 75],
  [497, 691, 44],
  [543, 675, 30],
  [503, 572, 36],
  [546, 591, 28],
  [550, 632, 22],
  [323, 651, 10],
  [308, 632, 24],
  [295, 610, 18],
  [309, 578, 17],
  [321, 604, 26],
  [316, 552, 24],
];

// Shrubs the lidar or the aerial photos made of parts of a building, or of its
// shade, that's modelled by hand. NZTM east and north, and a radius.
export const modelClearings = [
  // The Karori valve tower, and its footbridge over the reservoir.
  [1746752.3, 5427445, 8],
  [1746756.3, 5427436, 8],
  [1746764.3, 5427439, 5],
  // Under the verandah of the shops at 2 to 14 Riddiford Street.
  [1748836, 5425540, 1],
  // The footpath outside 126 Wakefield Street.
  [1748808, 5427554, 1.5],
  [1748812, 5427550, 1.5],
  // The low end of the Denis McGrath Bridge, over the motorway.
  [1748553, 5428803, 2.5],
  [1748557, 5428800, 2.5],
  [1748560.5, 5428796, 2.5],
  // Shade round the lobster loos on Queens Wharf, and two cars beside them.
  [1748924, 5428214.5, 7.5],
  [1748928.5, 5428219, 4.5],
  [1748934.5, 5428211.2, 3],
  // The ventilators beside 3 Queens Wharf, and the cover over its stairs.
  [1748912.4, 5428109.5, 1.6],
  [1748906.2, 5428163.6, 1.6],
  [1748966.8, 5428112.5, 2.6],
];

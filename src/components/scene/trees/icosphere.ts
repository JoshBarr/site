// Apart from geometry.ts so the impostors' worker can have it without three.

/** Unit icosahedron, each face split in four `subdivisions` times. */
export function icosphere(subdivisions: number) {
  const t = (1 + Math.sqrt(5)) / 2;

  const points: number[][] = [
    [-1, t, 0],
    [1, t, 0],
    [-1, -t, 0],
    [1, -t, 0],
    [0, -1, t],
    [0, 1, t],
    [0, -1, -t],
    [0, 1, -t],
    [t, 0, -1],
    [t, 0, 1],
    [-t, 0, -1],
    [-t, 0, 1],
  ].map(([x, y, z]) => {
    const l = Math.hypot(x, y, z);

    return [x / l, y / l, z / l];
  });

  const faces = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1],
  ];

  const midpoints = new Map<string, number>();

  const midpoint = (a: number, b: number) => {
    const key = a < b ? `${a}/${b}` : `${b}/${a}`;
    const known = midpoints.get(key);

    if (known !== undefined) return known;
    const [x, y, z] = points[a].map((v, i) => v + points[b][i]);
    const l = Math.hypot(x, y, z);
    points.push([x / l, y / l, z / l]);
    midpoints.set(key, points.length - 1);

    return points.length - 1;
  };

  let split = faces;

  for (let level = 0; level < subdivisions; level++) {
    split = split.flatMap(([a, b, c]) => {
      const ab = midpoint(a, b);
      const bc = midpoint(b, c);
      const ca = midpoint(c, a);

      return [
        [a, ab, ca],
        [b, bc, ab],
        [c, ca, bc],
        [ab, bc, ca],
      ];
    });
  }

  return { points, faces: split };
}

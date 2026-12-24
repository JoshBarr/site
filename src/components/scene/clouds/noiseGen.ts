/** Two R8 volumes followed by the RG8 weather map. */
export interface CloudNoiseBytes {
  body: Uint8Array;
  detail: Uint8Array;
  weather: Uint8Array;
}

export function unpackCloudNoise(
  file: Uint8Array,
  size: number,
  weatherSize: number
): CloudNoiseBytes | null {
  const count = size ** 3;

  if (file.length !== count * 2 + weatherSize ** 2 * 2) return null;

  return {
    body: file.subarray(0, count),
    detail: file.subarray(count, 2 * count),
    weather: file.subarray(2 * count),
  };
}

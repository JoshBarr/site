/**
 * Height exaggeration: the terrain, and what stands on it, drawn this many
 * times as high as it is, about sea level, so coastlines don't move. Fixed:
 * the tiles keep real metres and it's applied as they load and in the
 * shaders, so changing it is this line and a reload. Two build scripts
 * assume it too: scripts/power/build_power.py's VERTICAL_SCALE (wires kept
 * clear of the drawn ground) and scripts/buildings/build_tiles.mjs's
 * MAX_VERTICAL_SCALE (1.3, slack for walls on slopes).
 */
export const VERTICAL_SCALE = 1.15;

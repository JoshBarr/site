import {
  BASE,
  SPLIT,
  WORLD,
  CAPACITY,
  RADIUS,
  INNER,
  LEVELS,
  PAGE,
  REACH,
  SIDE,
  TRIANGLES,
  MAX_PAIRS,
} from "./pages";

// Binding numbers are shared by the entry points. WebGPU infers the
// subset used by each pipeline, keeping each stage below eight buffers.
export const shaders = /* wgsl */ `
const capacity = ${CAPACITY}u;
const side = ${SIDE}u;
const run = ${TRIANGLES * 3}u;
const pitch = ${PAGE}u;
const maxPairs = ${MAX_PAIRS}u;

struct View {
  world: mat4x4f,
  basis: mat4x4f,
  eye: vec4f,
  // Number of active tiles, invalidation rectangles and update serial.
  counts: vec4u,
  // Full mode adds one grid aligned to the animated caster camera.
  // Lower left, page width, refitted this update.
  localGrid: vec4f,
}
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var depth: texture_2d<f32>;
@group(0) @binding(2) var<storage, read_write> keys: array<atomic<u32>>;

@compute @workgroup_size(8,8)
fn mark(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(depth);
  let pixel = id.xy * 4u + 2u;
  if (any(pixel >= size)) { return; }
  let depthValue = textureLoad(depth,pixel,0).r;
  if (depthValue >= 1.0) { return; }
  let uv = (vec2f(pixel)+0.5)/vec2f(size);
  let h = view.world * vec4f(uv * vec2f(2,-2) + vec2f(-1,1), depthValue, 1);
  let world = h.xyz/h.w;
  let d = distance(world,view.eye.xyz);
  var level = clamp(ceil(log2(max(d / ${RADIUS * BASE}.0, 1.0))), 0.0, ${LEVELS - 1}.0);
  let width = ${BASE}.0 * exp2(level);
  let p = (view.basis * vec4f(world,1)).xy;
  var cell = vec2i(floor(p / width));
  if (view.localGrid.z > 0.0) {
    let grid = (p-view.localGrid.xy)/view.localGrid.z;
    if (all(grid>=vec2f(0)) && all(grid<vec2f(${SIDE}.0))) {
      level = ${LEVELS}.0;
      cell = ${WORLD ? "vec2i(floor(p / view.localGrid.z))" : "vec2i(grid)"};
    }
  }
  let wrapped = vec2u(cell) & vec2u(${SIDE - 1}u);
  let slot = (u32(level)*${SIDE}u+wrapped.y)*${SIDE}u+wrapped.x;
  let key = vec2u(cell + vec2i(32768));
  atomicStore(&keys[slot], key.x | (key.y << 16u));
}

// Each slot has one owner. First classify all slots, protecting every
// current hit before a miss is allowed to claim an eviction candidate.
struct Entry {
  address: u32,
  key: u32,
  last: u32,
  pad: u32,
  origin: vec4f, // lower left, page width and 2/width
}
struct Cache {
  entries: array<Entry, ${CAPACITY}>,
  candidates: array<u32, ${CAPACITY * 3}>,
  dirty: array<u32, ${CAPACITY}>,
}
struct Counters {
  free: atomic<u32>,
  old: atomic<u32>,
  recent: atomic<u32>,
  misses: atomic<u32>,
  hits: atomic<u32>,
  dirty: atomic<u32>,
  overflow: atomic<u32>,
  // These four cumulative diagnostics survive the per-update clear.
  pagesDrawn:u32,
  missing:u32,
  peakPairs:u32,
  overflows:u32,
}
@group(0) @binding(3) var<storage, read_write> table: array<vec4f>;
@group(0) @binding(4) var<storage, read_write> cache: Cache;
@group(0) @binding(5) var<storage, read_write> counts: Counters;
@group(0) @binding(6) var<storage, read> invalid: array<vec4f>;

fn overlaps(page:vec4f, rect:vec4f) -> bool {
  let pad = page.z / ${INNER}.0;
  return all(rect.xy <= page.xy + page.z + pad) && all(rect.zw >= page.xy - pad);
}

@compute @workgroup_size(64)
fn classify(@builtin(global_invocation_id) id:vec3u) {
  let slot = id.x;
  if (slot >= capacity) { return; }
  let entry = cache.entries[slot];
  if (entry.key != 0u) {
    let key = atomicLoad(&keys[entry.address]);
    var stale = key != 0u && key != entry.key;
    // The split path restores static depth before this pass. The
    // original prototype re-rasterises pages touched by other casters.
    if (entry.address >= ${LEVELS}u*side*side) {
      stale = stale || view.localGrid.w != 0.0 || (!${SPLIT} && atomicLoad(&pool[capacity*pitch*pitch+slot]) != 0u);
    }
    for(var i=0u; i<view.counts.y && !stale; i++) {
      stale = overlaps(entry.origin,invalid[i]);
    }
    if (!stale) {
      if (key != 0u) {
        cache.entries[slot].last = view.counts.z;
        atomicAdd(&counts.hits,1u);
      } else if (view.counts.z-entry.last > 30u) {
        cache.candidates[capacity+atomicAdd(&counts.old,1u)] = slot;
      } else {
        cache.candidates[capacity*2u+atomicAdd(&counts.recent,1u)] = slot;
      }
      return;
    }
    table[entry.address] = vec4f(0);
    cache.entries[slot].key = 0u;
  }
  cache.candidates[atomicAdd(&counts.free,1u)] = slot;
}

@compute @workgroup_size(64)
fn allocate(@builtin(global_invocation_id) id:vec3u) {
  let address = id.x;
  let key = atomicLoad(&keys[address]);
  // Evictions only touch addresses with no requests. Never read their
  // table entries in this dispatch.
  if (key == 0u) { return; }
  if (table[address].w != 0.0) { return; }
  let n = atomicAdd(&counts.misses,1u);
  let free = atomicLoad(&counts.free);
  let old = atomicLoad(&counts.old);
  if (n >= free + old + atomicLoad(&counts.recent)) { return; }
  var index = n;
  if (n >= free) { index = capacity + n-free; }
  if (n >= free+old) { index = 2u*capacity + n-free-old; }
  let slot = cache.candidates[index];
  let previous = cache.entries[slot];
  if (previous.key != 0u) { table[previous.address] = vec4f(0); }
  let cell = vec2f(f32(key & 65535u),f32(key >> 16u)) - 32768.0;
  let width = ${BASE}.0 * exp2(f32(address/(side*side)));
  var origin = vec4f(cell*width,width,2.0/width);
  if (address >= ${LEVELS}u*side*side) {
    let base = select(view.localGrid.xy,vec2f(0),${WORLD});
    origin = vec4f(base + cell*view.localGrid.z,view.localGrid.z,2.0/view.localGrid.z);
  }
  cache.entries[slot] = Entry(address,key,view.counts.z,0u,origin);
  // In world mode 3 needs a building snapshot, 2 needs trees and
  // 1 is clean. Split mode saves the trees along with the buildings.
  let fresh = ${SPLIT} && address >= ${LEVELS}u*side*side;
  table[address] = vec4f(cell,f32(slot),select(1.0,${WORLD ? 3 : 2}.0,fresh));
  cache.dirty[atomicAdd(&counts.dirty,1u)] = slot;
}

// Indirect dispatch and draw arguments are separate from shader storage
// during their respective dispatches.
@group(0) @binding(7) var<storage, read_write> dispatch: array<u32>;
@group(0) @binding(8) var<storage, read_write> pool: array<atomic<u32>>;
@compute @workgroup_size(1)
fn prepare() {
  let dirty = atomicLoad(&counts.dirty);
  dispatch[0] = pitch*pitch/256u;
  dispatch[1] = dirty;
  dispatch[2] = 1u;
  dispatch[3] = view.counts.x;
  dispatch[4] = dirty;
  dispatch[5] = 1u;
}

@compute @workgroup_size(256)
fn clearPages(@builtin(global_invocation_id) id:vec3u) {
  let slot = cache.dirty[id.y];
  atomicStore(&pool[slot*pitch*pitch + id.x],0u);
  if (id.x == 0u && cache.entries[slot].address >= ${LEVELS}u*side*side) {
    atomicStore(&pool[capacity*pitch*pitch+slot],0u);
  }
}

// Keep a GPU-only snapshot for each local address. Each workgroup
// owns one page, so a restore never races with clearing its dirty flag.
@group(0) @binding(16) var<storage, read_write> snapshot: array<u32>;
var<workgroup> saveTag: vec4f;
@compute @workgroup_size(128)
fn saveStatic(@builtin(workgroup_id) g:vec3u, @builtin(local_invocation_index) lane:u32) {
  let address = ${LEVELS}u*side*side+g.x;
  if (lane == 0u) { saveTag = table[address]; }
  let tag = workgroupUniformLoad(&saveTag);
  if (tag.w != ${WORLD ? 3 : 2}.0) { return; }
  let slot = u32(tag.z);
  for(var i=lane; i<pitch*pitch; i+=128u) {
    snapshot[g.x*pitch*pitch+i] = atomicLoad(&pool[slot*pitch*pitch+i]);
  }
  if (lane==0u) {
    table[address].w = ${WORLD ? 2 : 1}.0;
    ${WORLD ? "if (sways(tag.xy)) { atomicStore(&pool[capacity*pitch*pitch+slot],1u); }" : ""}
  }
}

// A tree can sway only near the eye. Use page distance in the light
// plane with crown padding so crossing a page edge cannot clip motion.
fn sways(cell:vec2f) -> bool {
  let eye = (view.basis * vec4f(view.eye.xyz,1)).xy;
  let width = view.localGrid.z;
  let nearest = clamp(eye,cell*width,(cell+1.0)*width);
  return view.eye.w > 0.0 && distance(eye,nearest) <= view.eye.w + 40.0;
}

var<workgroup> restorePage: u32;
@compute @workgroup_size(128)
fn restoreStatic(@builtin(workgroup_id) g:vec3u, @builtin(local_invocation_index) lane:u32) {
  let address = ${LEVELS}u*side*side+g.x;
  if (lane == 0u) {
    let tag = table[address];
    if (tag.w != 0.0) {
      let slot = u32(tag.z);
      let flag = capacity*pitch*pitch+slot;
      let moving = ${WORLD ? "select(0u,1u,sways(tag.xy))" : "0u"};
      let touched = atomicExchange(&pool[flag],moving);
      if ((touched | moving) != 0u) { restorePage = slot+1u; }
      ${
        WORLD
          ? `
      // A page outside the previous raster window may have been
      // restored without its trees. Keep the redraw pending until
      // the window covers the page again.
      let relative=tag.xy-round(view.localGrid.xy/view.localGrid.z);
      let outside=any(relative<vec2f(0)) || any(relative>=vec2f(${SIDE}.0));
      let pending=outside && tag.w==2.0;
      table[address].w=select(1.0,2.0,restorePage!=0u || pending);`
          : ""
      }
    }
  }
  let page = workgroupUniformLoad(&restorePage);
  if (page == 0u) { return; }
  let slot = page-1u;
  for(var i=lane; i<pitch*pitch; i+=128u) {
    atomicStore(&pool[slot*pitch*pitch+i],snapshot[g.x*pitch*pitch+i]);
  }
}

// Tile records describe the streamed geometry mirror. A tile stays at
// the same offset until it leaves the selected set. The high bit of the
// index offset signals 32-bit indices.
struct Tile {
  vertex: u32,
  index: u32,
  count: u32,
  bounds: u32,
  rect: vec4f,
}
@group(0) @binding(9) var<storage, read> tiles: array<Tile>;
@group(0) @binding(10) var<storage, read> geometry: array<u32>;
@group(0) @binding(11) var<storage, read_write> boxes: array<vec4f>;

fn point(tile:Tile,i:u32) -> vec3f {
  let k = (tile.index & 0x7fffffffu) + i;
  var v:u32;
  if ((tile.index & 0x80000000u) != 0u) {
    v = geometry[k];
  } else {
    v = (geometry[k>>1u] >> ((k&1u)*16u)) & 65535u;
  }
  let at = tile.vertex+v*3u;
  let p = bitcast<vec3f>(vec3u(geometry[at],geometry[at+1u],geometry[at+2u]));
  return (view.basis * vec4f(p,1)).xyz;
}

// Only new tiles (first in the list) need projected cluster bounds.
// Changing the sun makes all tiles new.
@compute @workgroup_size(64)
fn project(@builtin(global_invocation_id) id:vec3u) {
  let tile = tiles[id.y];
  let first = id.x*run;
  if (first >= tile.count) { return; }
  var lo = vec2f(1e10);
  var hi = -lo;
  for(var i=first;i<min(tile.count,first+run);i++){
    let p = point(tile,i).xy;
    lo = min(lo,p);
    hi = max(hi,p);
  }
  boxes[tile.bounds + id.x] = vec4f(lo,hi);
}

struct Args {
  vertices:u32,
  instances:atomic<u32>,
  firstVertex:u32,
  firstInstance:u32,
}
@group(0) @binding(12) var<storage, read_write> pairs:array<vec2u>;
@group(0) @binding(13) var<storage, read_write> args:Args;

// Each group tests one tile against one dirty page. The surviving
// instances pack (tile, slot) and the cluster's first index.
@compute @workgroup_size(64)
fn cull(@builtin(workgroup_id) g:vec3u, @builtin(local_invocation_index) lane:u32) {
  let slot = cache.dirty[g.y];
  let page = cache.entries[slot].origin;
  let tile = tiles[g.x];
  if (!overlaps(page,tile.rect)) { return; }
  for(var j=lane; j*run<tile.count; j+=64u) {
    if (overlaps(page,boxes[tile.bounds+j])) {
      let at = atomicAdd(&args.instances,1u);
      if (at < maxPairs) {
        pairs[at] = vec2u((g.x<<16u)|slot,j*run);
      } else {
        atomicStore(&counts.overflow,1u);
      }
    }
  }
}

@compute @workgroup_size(1)
fn finish() {
  args.vertices = run;
  let total = atomicMin(&args.instances,maxPairs);
  let dirty = atomicLoad(&counts.dirty);
  counts.pagesDrawn += dirty;
  counts.missing += atomicLoad(&counts.misses) - dirty;
  counts.peakPairs = max(counts.peakPairs,total);
  counts.overflows += atomicLoad(&counts.overflow);
}

// Render stages need read-only bindings even for compute outputs.
@group(0) @binding(14) var<storage, read> jobs:array<vec2u>;
@group(0) @binding(15) var<storage, read> resident:Cache;
struct Hit {
  @builtin(position) position: vec4f,
  @location(0) @interpolate(flat) slot:u32,
}
@vertex fn building(@builtin(vertex_index) i:u32, @builtin(instance_index) instance:u32) -> Hit {
  let job = jobs[instance];
  let slot = job.x & 65535u;
  let tile = tiles[job.x>>16u];
  let k = job.y+i;
  if (k>=tile.count) { return Hit(vec4f(2,2,2,1),slot); }
  let p = point(tile,k);
  let page = resident.entries[slot].origin;
  let xy = ((p.xy-page.xy)*page.w - 1.0) * (${INNER}.0 / ${PAGE}.0);
  return Hit(vec4f(xy.x,-xy.y,0.5+p.z/${2 * REACH}.0,1),slot);
}

// All instances rasterise onto a single page. Reversed positive float
// depth sorts as unsigned bits and clears to zero.
@fragment fn store(hit:Hit) {
  let pixel = vec2u(hit.position.xy);
  let index = (hit.slot*pitch + pixel.y)*pitch + pixel.x;
  atomicMax(&pool[index],bitcast<u32>(hit.position.z));
}
`;

// This benchmark uses the completed opaque depth of the SAME frozen frame.
// A previous moving frame cannot safely be substituted for this depth.
struct View {
  clip: mat4x4f,
  size: vec2u,
  reversed: u32,
  items: u32,
}
struct Item {
  low: vec3f,
  word: f32,
  high: vec3f,
  words: f32,
}
struct Run {
  first: u32,
  end: u32,
  offset: u32,
  countField: u32,
}
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var surface: texture_depth_multisampled_2d;
@group(0) @binding(2) var<storage,read_write> fine: array<f32>;
@group(0) @binding(3) var<storage,read_write> coarse: array<f32>;
@group(0) @binding(4) var<storage,read> boxes: array<Item>;
@group(0) @binding(5) var<storage,read_write> address: array<u32>;
@group(0) @binding(6) var<storage,read> runs: array<Run>;
@group(0) @binding(7) var<storage,read_write> draws: array<u32>;
@group(0) @binding(8) var<storage,read> source: array<u32>;
@group(0) @binding(9) var<storage,read_write> packed: array<u32>;

fn distanceKey(d: f32) -> f32 {
  return select(d, -d, view.reversed != 0);
}

fn columns(step: u32) -> u32 {
  return (view.size.x + step - 1) / step;
}

// Keep the farthest sample including uncovered samples at silhouettes.
// Every lane handles a 2x2 square. Reduce each 8x8 tile in shared memory.
var<workgroup> scratch: array<f32,16>;
@compute @workgroup_size(4,4)
fn reduceDepth(@builtin(global_invocation_id) p: vec3u,
               @builtin(local_invocation_index) lane: u32,
               @builtin(workgroup_id) tile: vec3u) {
  var far = -2.0;
  for (var i=0u; i<4u; i++){
    let at = min(p.xy * 2u + vec2u(i%2, i/2), view.size-1);
    for(var sample=0u;sample<textureNumSamples(surface);sample++){
      far = max(far,distanceKey(textureLoad(surface,at,sample)));
    }
  }
  scratch[lane]=far;
  workgroupBarrier();
  if(lane==0){
    for(var i=1u;i<16u;i++){ far=max(far,scratch[i]); }
    fine[tile.y*columns(8)+tile.x]=far;
  }
}

@compute @workgroup_size(8,8)
fn reduceTiles(@builtin(global_invocation_id) p: vec3u) {
  if(any(p.xy*32u>=view.size)){return;}
  var far = -2.0;
  for(var i=0u;i<16u;i++){
    let at=p.xy*4u+vec2u(i%4,i/4);
    if(all(at*8u<view.size)){far=max(far,fine[at.y*columns(8)+at.x]);}
  }
  coarse[p.y*columns(32)+p.x]=far;
}

fn visible(box: Item, useDepth: bool) -> bool {
  var lo=vec2f(1e20);
  var hi=vec2f(-1e20);
  var near=2.0;
  for(var i=0u;i<8u;i++){
    let corner=select(box.low,box.high,(vec3u(i)&vec3u(1,2,4))!=vec3u(0));
    let h=view.clip*vec4f(corner,1);
    if(h.w<=0.0){return true;}
    let ndc=h.xyz/h.w;
    let xy=ndc.xy*vec2f(0.5,-0.5)+0.5;
    lo=min(lo,xy);
    hi=max(hi,xy);
    near=min(near,distanceKey(ndc.z));
  }
  let size=vec2f(view.size);
  let a=lo*size-6.0;
  let b=hi*size+6.0;
  if(any(b<vec2f(0))||any(a>=size)){return false;}
  if(!useDepth){return true;}
  let step=select(8u,32u,any(b-a>vec2f(48)));
  let start=vec2u(max(a,vec2f(0)))/step;
  let end=vec2u(min(b,size-1.0))/step;
  // Count near-plane crossings, ties, and uncertain rounded depths as visible.
  let limit=near-max(0.00001,abs(near)*0.0001);
  for(var y=start.y;y<=end.y;y++){
    for(var x=start.x;x<=end.x;x++){
      let at=y*columns(step)+x;
      if(step==8u){
        if(fine[at]>=limit){return true;}
      }else if(coarse[at]>=limit){return true;}
    }
  }
  return false;
}

@compute @workgroup_size(64)
fn testBounds(@builtin(global_invocation_id) p: vec3u){
  if(p.x<view.items){address[p.x]=select(0u,1u,visible(boxes[p.x],true));}
}

@compute @workgroup_size(64)
fn testFrustum(@builtin(global_invocation_id) p: vec3u){
  if(p.x<view.items){address[p.x]=select(0u,1u,visible(boxes[p.x],false));}
}

// Keep the original index order. Every item except the tail has
// the same width in a run, so only survivor ranks need a prefix sum.
var<workgroup> prefix: array<u32,128>;
var<workgroup> emitted: u32;
@compute @workgroup_size(128)
fn scan(@builtin(workgroup_id) p: vec3u, @builtin(local_invocation_index) lane: u32){
  let run=runs[p.x];
  let width=u32(boxes[run.first].words);
  // Width is measured in 16-bit units. The ID variant writes one u32 per card.
  let ids = run.countField == 1 && width == 2;
  for(var base=run.first;base<run.end;base+=128){
    let i=base+lane;
    var keep=0u;
    if(i<run.end){keep=address[i];}
    prefix[lane]=keep;
    workgroupBarrier();
    for(var step=1u;step<128u;step*=2u){
      var v=prefix[lane];
      if(lane>=step){v+=prefix[lane-step];}
      workgroupBarrier();
      prefix[lane]=v;
      workgroupBarrier();
    }
    let before=emitted;
    if(keep!=0){
      let dst=run.offset+(before+prefix[lane]-1)*((width+1)/2);
      if(ids){
        packed[dst] = u32(boxes[i].word);
      }else{
        address[i] = dst + 1;
      }
    }
    workgroupBarrier();
    if(lane==127){ emitted+=prefix[127]; }
    workgroupBarrier();
  }
  if(lane==0){
    var count=emitted*width;
    if(address[run.end-1]!=0){count-=width-u32(boxes[run.end-1].words);}
    if(run.countField==2){count/=2;}
    draws[p.x*5+(run.countField%2)]=select(count,emitted,run.countField==1);
  }
}

// The final building block may end midway through a word. The indirect
// index count excludes padding. Tree records contain three whole words.
@compute @workgroup_size(64)
fn scatter(@builtin(global_invocation_id) p: vec3u){
  let i=p.x;
  if(i>=view.items||address[i]==0u){return;}
  let item=boxes[i];
  for(var j=0u;j<(u32(item.words)+1)/2;j++){
    packed[address[i]-1+j]=source[u32(item.word)+j];
  }
}

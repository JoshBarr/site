// Moving-frame cost of the ground's place in the opaque order. Only the
// camera changes. Keep the original scene as the control on both sides.
// VARIANTS=scripts/perf/meter-raster.mjs node scripts/perf/meter.mjs day
const order = (value) => `
  const was=[];
  C.scene.traverse(o=>{
    if(o.geometry?.attributes.tileA && o.layers.isEnabled(0)){
      was.push([o,o.renderOrder]);
      o.renderOrder=${value};
    }
  });
  if(!was.length) throw Error("No camera terrain");
  return ()=>{for(const [mesh,order] of was)mesh.renderOrder=order;};
`;

export default {
  "(nothing)": "return () => {};",
  "terrain before buildings": order(-3),
  "terrain after cards": order(3),
};

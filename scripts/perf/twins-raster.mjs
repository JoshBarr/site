// Optional TWINS module for meter.mjs. The ceiling variants deliberately
// change the image. They estimate whether even removing a filter could pay
// for extra storage or a tile-classification pass. Verify "pipelines twinned"
// after a Three upgrade, as these patterns depend on its generated WGSL.
//
// For cards, bound the remaining alpha by treating every unread atlas
// sample as fully opaque. Keep the usual cutout if the bound is uncertain.
const card = String.raw`(nodeVar7 = textureSampleLevel\( [^;]+;\s*)(nodeVar8 = textureSampleLevel\( [^;]+;\s*)(nodeVar11 = textureSampleLevel\( [^;]+;\s*)(let nodeConst47 = [^;]+;)`;

const guard =
  "if (nodeVar7.w*nodeVarying5.x+nodeVarying5.y+nodeVarying5.z+0.00001 < mix(0.5,0.3,nodeVarying5.w/5.0)) {discard;}";

const half =
  "if (nodeVar7.w*nodeVarying5.x+nodeVar8.w*nodeVarying5.y+nodeVarying5.z+0.00001 < mix(0.5,0.3,nodeVarying5.w/5.0)) {discard;}";

const lens = String.raw`(nodeVar3 = \( object.nodeUniform1 \* vec2<f32>\( nodeConst0 \) \);)([\s\S]+?)(\n\s*\}\s*\n\s*let nodeConst\d+ = max\( \( - nodeVar0.w)`;

export default {
  "card: one bound": [[card, "$1" + guard + "$2$3$4"]],
  "card: two bound": [[card, "$1$2" + half + "$3$4"]],
  "ceiling: one atlas sample": [[card, "$1let nodeConst47 = nodeVar7;"]],
  "ceiling: no spread": {
    has: String.raw`nodeVar22 = \( nodeVar22 \+ \( vec4<f32>`,
    rules: [[lens, "$1$3"]],
  },
  "ceiling: light vertex": [
    [
      String.raw`(nodeVar1 = floor\( nodeConst0 \);)\s*if \( \( \( nodeConst0.x == nodeVar1.x [\s\S]*?varyings.nodeVarying0 = nodeVar0;`,
      "$1 let height=textureLoad(nodeUniform0,vec2i(nodeVar1),i32(tileA.w),0).xy; varyings.nodeVarying0 = vec3f(dot(height,vec2f(2040,7.96875))-1000.0,0,0);",
    ],
  ],
  control: [[card, "$1 $2$3$4"]],
};

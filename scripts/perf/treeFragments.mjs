// Loaded only by the WebGPU patch benchmark. Keep the pipeline descriptors
// until we can replay the camera cards with the same uniforms and atlas.
export function rememberPipelines() {
  const proto = GPUDevice.prototype;
  const pipelines = (window.treePipelines = new WeakMap());

  for (const name of ["createRenderPipeline", "createRenderPipelineAsync"]) {
    const create = proto[name];
    proto[name] = function (desc) {
      // Three reuses the descriptor.
      const { layout, vertex, primitive, fragment } = desc;
      const pipeline = create.call(this, desc);

      const save = (p) =>
        pipelines.set(p, { layout, vertex, primitive, fragment });

      if (pipeline.then) pipeline.then(save);
      else save(pipeline);

      return pipeline;
    };
  }
}

// Count overlapping fragments at pixel centres, before depth rejection.
// Red counts atlas cuts, blue the LOD mask, green the rest. A single sample
// per pixel keeps the comparison independent of MSAA. No scene edits.
export async function countFragments() {
  const { renderer } = window.__cost;
  const backend = renderer.backend;
  const { device, _draw } = backend;
  let args;
  backend._draw = function (...a) {
    const { object: o } = a[0];
    const g = o.geometry;

    if (
      !o.castShadow &&
      g?.attributes.tree &&
      g.attributes.corner &&
      g.indirect
    )
      args = a;

    return _draw.apply(this, a);
  };

  await new Promise(requestAnimationFrame);
  backend._draw = _draw;

  if (!args) throw Error("No pooled tree cards in the camera pass");

  const [ro, info, context, pipeline, bindings, vertices, params] = args;
  const { width, height } = renderer.domElement;
  const desc = window.treePipelines.get(pipeline);
  const shader = ro.getNodeBuilderState().fragmentShader;

  if (
    shader.split("discard;").length !== 3 ||
    !shader
      .slice(shader.indexOf("discard;"), shader.lastIndexOf("discard;"))
      .includes("DiffuseColor.w <=") ||
    !shader.includes("return output;")
  )
    throw Error(
      "Expected the LOD mask and alpha cut on the camera tree material"
    );

  const code = shader
    .replace(
      "return output;",
      "output.color = vec4<f32>(0,1,0,1); return output;"
    )
    .replace("discard;", "output.color = vec4<f32>(0,0,1,1); return output;")
    .replace("discard;", "output.color = vec4<f32>(1,0,0,1); return output;");

  const format = "rgba16float";
  const add = { srcFactor: "one", dstFactor: "one", operation: "add" };

  const probe = await device.createRenderPipelineAsync({
    ...desc,
    fragment: {
      ...desc.fragment,
      module: device.createShaderModule({ code }),
      targets: [{ format, blend: { color: add, alpha: add } }],
    },
  });

  const size = [width, height];

  const texture = device.createTexture({
    size,
    format,
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
  });

  const bytesPerRow = Math.ceil((width * 8) / 256) * 256;

  const buffer = device.createBuffer({
    size: bytesPerRow * height,
    usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
  });

  const encoder = device.createCommandEncoder();

  const pass = encoder.beginRenderPass({
    colorAttachments: [
      { view: texture.createView(), loadOp: "clear", storeOp: "store" },
    ],
  });

  backend._draw(ro, info, context, probe, bindings, vertices, params, pass, {
    attributes: [],
    bindingGroups: [],
  });
  pass.end();
  encoder.copyTextureToBuffer({ texture }, { buffer, bytesPerRow }, size);
  device.queue.submit([encoder.finish()]);
  await buffer.mapAsync(GPUMapMode.READ);
  const values = new Float16Array(buffer.getMappedRange());

  let rejected = 0,
    masked = 0,
    kept = 0,
    peak = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * bytesPerRow) / 2 + x * 4;
      rejected += values[i];
      kept += values[i + 1];
      masked += values[i + 2];
      peak = Math.max(peak, values[i + 3]);
    }
  }

  buffer.unmap();
  buffer.destroy();
  texture.destroy();

  if (!kept || !rejected || peak >= 2048)
    throw Error("Invalid coverage counter");

  return { rejected, masked, kept, peak };
}
